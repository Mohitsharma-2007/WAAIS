import { google } from 'googleapis';
import { oAuth2Client, authorize } from '../services/googleAuth.js';
import fs from 'fs';
import { isPathAllowed } from '../config/env.js';

// Lazy initialize the Drive API client
let drive;
async function getDriveClient() {
    if (!drive) {
        const isAuth = await authorize();
        if (!isAuth) {
            throw new Error("Google account is not authorized. The user must run scripts/auth-google.js first.");
        }
        drive = google.drive({ version: 'v3', auth: oAuth2Client });
    }
    return drive;
}

export const driveDeclarations = [
    {
        name: "search_drive",
        description: "Search for files in Google Drive. Returns up to 10 matching files with IDs.",
        parameters: {
            type: "object",
            properties: {
                query: {
                    type: "string",
                    description: "The Google Drive search query (e.g., \"name contains 'budget'\")."
                }
            },
            required: ["query"]
        }
    },
    {
        name: "download_file",
        description: "Download a file from Google Drive to the local file system.",
        parameters: {
            type: "object",
            properties: {
                fileId: { type: "string", description: "The Google Drive file ID." },
                destinationPath: { type: "string", description: "The absolute local path to save the file." }
            },
            required: ["fileId", "destinationPath"]
        }
    },
    {
        name: "upload_file",
        description: "Upload a local file to Google Drive.",
        parameters: {
            type: "object",
            properties: {
                sourcePath: { type: "string", description: "The absolute local path of the file to upload." },
                fileName: { type: "string", description: "The name the file should have in Google Drive." },
                folderId: { type: "string", description: "Optional. The parent folder ID in Drive to upload into." }
            },
            required: ["sourcePath", "fileName"]
        }
    },
    {
        name: "move_file",
        description: "Move a file in Google Drive to a new folder.",
        parameters: {
            type: "object",
            properties: {
                fileId: { type: "string", description: "The Google Drive file ID to move." },
                newFolderId: { type: "string", description: "The folder ID to move the file into." }
            },
            required: ["fileId", "newFolderId"]
        }
    }
];

export async function searchDrive(query) {
    const client = await getDriveClient();
    try {
        const res = await client.files.list({
            q: query,
            pageSize: 10,
            fields: 'nextPageToken, files(id, name, mimeType)'
        });
        const files = res.data.files;
        if (files.length === 0) {
            return { message: "No files found." };
        }
        return { count: files.length, files: files };
    } catch (error) {
        throw new Error(`Failed to search drive: ${error.message}`);
    }
}

export async function downloadFile(fileId, destinationPath) {
    if (!isPathAllowed(destinationPath)) {
        throw new Error(`Access denied: Destination path ${destinationPath} is not within configured allowed directories.`);
    }

    const client = await getDriveClient();
    try {
        const dest = fs.createWriteStream(destinationPath);
        return new Promise((resolve, reject) => {
            client.files.get(
                { fileId: fileId, alt: 'media' },
                { responseType: 'stream' },
                (err, res) => {
                    if (err) return reject(new Error(`Failed to fetch file: ${err.message}`));
                    res.data
                        .on('end', () => resolve({ status: "success", destination: destinationPath }))
                        .on('error', err => reject(new Error(`Stream error: ${err.message}`)))
                        .pipe(dest);
                }
            );
        });
    } catch (error) {
        throw new Error(`Failed to download file: ${error.message}`);
    }
}

export async function uploadFile(sourcePath, fileName, folderId = null) {
    if (!isPathAllowed(sourcePath)) {
        throw new Error(`Access denied: Source path ${sourcePath} is not within configured allowed directories.`);
    }

    // Check if local file exists
    if (!fs.existsSync(sourcePath)) {
        throw new Error(`File does not exist: ${sourcePath}`);
    }

    const client = await getDriveClient();
    try {
        const fileMetadata = { name: fileName };
        if (folderId) {
            fileMetadata.parents = [folderId];
        }
        const media = {
            mimeType: 'application/octet-stream', // Let Drive infer the type, or default stream
            body: fs.createReadStream(sourcePath)
        };
        const res = await client.files.create({
            requestBody: fileMetadata,
            media: media,
            fields: 'id'
        });
        return { status: "success", fileId: res.data.id };
    } catch (error) {
        throw new Error(`Failed to upload file: ${error.message}`);
    }
}

export async function moveFile(fileId, newFolderId) {
    const client = await getDriveClient();
    try {
        // Retrieve the existing parents to remove
        const file = await client.files.get({
            fileId: fileId,
            fields: 'parents'
        });

        const previousParents = file.data.parents.join(',');

        // Move the file to the new folder
        const res = await client.files.update({
            fileId: fileId,
            addParents: newFolderId,
            removeParents: previousParents,
            fields: 'id, parents'
        });

        return { status: "success", fileId: res.data.id };
    } catch (error) {
        throw new Error(`Failed to move file: ${error.message}`);
    }
}
