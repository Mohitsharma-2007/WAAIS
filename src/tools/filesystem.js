import fs from 'fs/promises';
import { isPathAllowed } from '../config/env.js';
import path from 'path';

export const filesystemDeclarations = [
    {
        name: "list_directory",
        description: "List contents of a directory on the local system.",
        parameters: {
            type: "object",
            properties: {
                target_path: {
                    type: "string",
                    description: "The absolute path to the directory to list."
                }
            },
            required: ["target_path"]
        }
    },
    {
        name: "create_directory",
        description: "Create a new directory on the local system.",
        parameters: {
            type: "object",
            properties: {
                target_path: {
                    type: "string",
                    description: "The absolute path of the directory to create."
                }
            },
            required: ["target_path"]
        }
    },
    {
        name: "read_file",
        description: "Read the text contents of a file on the local system.",
        parameters: {
            type: "object",
            properties: {
                target_path: {
                    type: "string",
                    description: "The absolute path to the file to read."
                }
            },
            required: ["target_path"]
        }
    },
    {
        name: "write_file",
        description: "Write text contents to a file on the local system. Overwrites if exists.",
        parameters: {
            type: "object",
            properties: {
                target_path: {
                    type: "string",
                    description: "The absolute path to the file to write."
                },
                content: {
                    type: "string",
                    description: "The text content to write to the file."
                }
            },
            required: ["target_path", "content"]
        }
    },
    {
        name: "delete_local_file",
        description: "Deletes a file or an entire directory from the local OS.",
        parameters: { type: "object", properties: { target_path: { type: "string" } }, required: ["target_path"] }
    },
    {
        name: "rename_file",
        description: "Renames a file or directory on the local system.",
        parameters: { type: "object", properties: { target_path: { type: "string" }, new_name: { type: "string" } }, required: ["target_path", "new_name"] }
    },
    {
        name: "copy_file",
        description: "Copies a file from one path to another.",
        parameters: { type: "object", properties: { source_path: { type: "string" }, destination_path: { type: "string" } }, required: ["source_path", "destination_path"] }
    },
    {
        name: "move_local_file",
        description: "Moves a file or directory to a different location.",
        parameters: { type: "object", properties: { source_path: { type: "string" }, destination_path: { type: "string" } }, required: ["source_path", "destination_path"] }
    }
];

function resolveAgentPath(targetPath) {
    // If it's a valid Windows absolute path with a drive letter, keep it
    if (/^[a-zA-Z]:/.test(targetPath)) {
        return path.resolve(targetPath);
    }

    // Otherwise, it's either a relative path, or a hallucinated Unix-style absolute path like `/tmp/foo` or `/AI_summit`.
    // We strip leading slashes so `path.resolve` treats it as relative to CWD instead of jumping to the drive root.
    const cleanPath = targetPath.replace(/^[\/\\]+/, '');

    // Strip common hallucinated prefixes
    let relative = cleanPath;
    if (relative.startsWith('workspace/')) relative = relative.substring(10);
    if (relative.startsWith('workspace\\')) relative = relative.substring(10);
    if (relative.startsWith('tmp/')) relative = relative.substring(4);
    if (relative.startsWith('tmp\\')) relative = relative.substring(4);

    return path.resolve(process.cwd(), relative);
}

export async function listDirectory(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) {
        throw new Error(`Access denied: Path ${targetPath} is not within configured allowed directories.`);
    }

    try {
        const entries = await fs.readdir(targetPath, { withFileTypes: true });
        return {
            path: path.resolve(targetPath),
            contents: entries.map(entry => ({
                name: entry.name,
                isDirectory: entry.isDirectory(),
                isFile: entry.isFile()
            }))
        };
    } catch (error) {
        throw new Error(`Failed to list directory: ${error.message}`);
    }
}

export async function createDirectory(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) {
        throw new Error(`Access denied: Path ${targetPath} is not within configured allowed directories.`);
    }

    try {
        await fs.mkdir(targetPath, { recursive: true });
        return { status: "success", message: `Directory successfully created at ${targetPath}` };
    } catch (error) {
        throw new Error(`Failed to create directory: ${error.message}`);
    }
}

export async function readFile(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) {
        throw new Error(`Access denied: Path ${targetPath} is not within configured allowed directories.`);
    }

    try {
        const content = await fs.readFile(targetPath, 'utf8');
        return { content };
    } catch (error) {
        throw new Error(`Failed to read file: ${error.message}`);
    }
}

export async function writeFile(targetPath, content) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) {
        throw new Error(`Access denied: Path ${targetPath} is not within configured allowed directories.`);
    }

    const ext = path.extname(targetPath).toLowerCase();
    const BLOCKED_EXTENSIONS = ['.docx', '.pdf', '.xlsx', '.pptx', '.png', '.jpg', '.jpeg', '.gif', '.mp3', '.mp4', '.zip', '.exe'];

    if (BLOCKED_EXTENSIONS.includes(ext)) {
        throw new Error(`Cannot write plain text to binary format ${ext}. Please change the extension to .txt, .md, .csv, or .json to create a valid text document.`);
    }

    try {
        await fs.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.writeFile(targetPath, content, 'utf8');
        return { status: "success", message: `File successfully written to ${targetPath}` };
    } catch (error) {
        throw new Error(`Failed to write file: ${error.message}`);
    }
}

export async function deleteLocalFile(targetPath) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    try {
        const stat = await fs.stat(targetPath);
        if (stat.isDirectory()) {
            await fs.rm(targetPath, { recursive: true, force: true });
        } else {
            await fs.unlink(targetPath);
        }
        return { status: "success", message: `Deleted ${targetPath}` };
    } catch (e) { throw new Error(`Failed to delete: ${e.message}`); }
}

export async function renameFile(targetPath, newName) {
    targetPath = resolveAgentPath(targetPath);
    if (!isPathAllowed(targetPath)) throw new Error(`Access denied: ${targetPath}`);
    const newPath = path.join(path.dirname(targetPath), newName);
    try {
        await fs.rename(targetPath, newPath);
        return { status: "success", message: `Renamed to ${newPath}` };
    } catch (e) { throw new Error(`Failed to rename: ${e.message}`); }
}

export async function copyFile(sourcePath, destinationPath) {
    sourcePath = resolveAgentPath(sourcePath);
    destinationPath = resolveAgentPath(destinationPath);
    if (!isPathAllowed(sourcePath) || !isPathAllowed(destinationPath)) throw new Error(`Access denied`);
    try {
        await fs.copyFile(sourcePath, destinationPath);
        return { status: "success", message: `Copied to ${destinationPath}` };
    } catch (e) { throw new Error(`Failed to copy: ${e.message}`); }
}

export async function moveLocalFile(sourcePath, destinationPath) {
    sourcePath = resolveAgentPath(sourcePath);
    destinationPath = resolveAgentPath(destinationPath);
    if (!isPathAllowed(sourcePath) || !isPathAllowed(destinationPath)) throw new Error(`Access denied`);
    try {
        await fs.rename(sourcePath, destinationPath);
        return { status: "success", message: `Moved to ${destinationPath}` };
    } catch (e) { throw new Error(`Failed to move: ${e.message}`); }
}
