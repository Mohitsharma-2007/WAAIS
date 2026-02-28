import dns from 'dns';
import net from 'net';
import crypto from 'crypto';
import axios from 'axios';

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const whois = require('whois');

export const cybersecurityDeclarations = [
    {
        name: "whois_lookup",
        description: "Perform a WHOIS lookup to find domain registration details, registrant info, and expiry dates.",
        parameters: {
            type: "object",
            properties: {
                domain: { type: "string", description: "The domain name to lookup (e.g. google.com)" }
            },
            required: ["domain"]
        }
    },
    {
        name: "dns_lookup",
        description: "Perform a deep DNS record lookup (A, AAAA, MX, TXT) on a domain to map its infrastructure.",
        parameters: {
            type: "object",
            properties: {
                domain: { type: "string", description: "The domain to query (e.g. microsoft.com)" }
            },
            required: ["domain"]
        }
    },
    {
        name: "port_scan",
        description: "Perform a TCP port scan to determine which ports are open on a target host IP or Domain.",
        parameters: {
            type: "object",
            properties: {
                host: { type: "string", description: "Target IP or domain (e.g. 192.168.1.1 or scanme.nmap.org)" },
                ports: { type: "array", items: { type: "number" }, description: "Array of integer ports to scan (e.g. [21, 22, 80, 443])" }
            },
            required: ["host", "ports"]
        }
    },
    {
        name: "check_password_breach",
        description: "Securely check if a given password has been exposed in global data breaches without compromising privacy via k-anonymity.",
        parameters: {
            type: "object",
            properties: {
                password: { type: "string", description: "The raw plaintext password to verify." }
            },
            required: ["password"]
        }
    }
];

export async function whoisLookup(domain) {
    return new Promise((resolve, reject) => {
        whois.lookup(domain, (err, data) => {
            if (err) return reject(new Error(`WHOIS Lookup Failed: ${err.message}`));

            // Limit output size for LLM context
            resolve({ raw_data: data.substring(0, 1500) + '... (truncated)' });
        });
    });
}

export async function dnsLookup(domain) {
    const records = {};
    const types = ['A', 'AAAA', 'MX', 'TXT'];

    for (const type of types) {
        try {
            records[type] = await new Promise((resolve) => {
                dns.resolve(domain, type, (err, addresses) => {
                    resolve(err ? [] : addresses);
                });
            });
        } catch (e) { records[type] = `Error: ${e.message}`; } // ignore individually
    }
    return records;
}

function checkSinglePort(port, host) {
    return new Promise((resolve) => {
        const socket = new net.Socket();
        let status = 'closed';

        socket.on('connect', () => {
            status = 'open';
            socket.destroy();
        });

        socket.setTimeout(2000); // 2 second timeout per port
        socket.on('timeout', () => {
            status = 'filtered/timeout';
            socket.destroy();
        });

        socket.on('error', () => {
            status = 'closed';
        });

        socket.on('close', () => {
            resolve({ port, status });
        });

        socket.connect(port, host);
    });
}

export async function portScan(host, ports) {
    if (ports.length > 20) throw new Error("Maximum 20 ports per scan allowed to prevent flooding.");

    const scanPromises = ports.map(port => checkSinglePort(port, host));
    const results = await Promise.all(scanPromises);

    return { host, results };
}

export async function checkPasswordBreach(password) {
    // Generate SHA-1 Hash
    const shasum = crypto.createHash('sha1');
    shasum.update(password);
    const hash = shasum.digest('hex').toUpperCase();

    // Use k-anonymity: Only send first 5 chars
    const prefix = hash.substring(0, 5);
    const suffix = hash.substring(5);

    try {
        const response = await axios.get(`https://api.pwnedpasswords.com/range/${prefix}`);
        const hashes = response.data.split('\n');

        for (const line of hashes) {
            const [returnedSuffix, count] = line.trim().split(':');
            if (returnedSuffix === suffix) {
                return {
                    status: "breached",
                    times_pwned: parseInt(count, 10),
                    message: `WARNING: This password has been exposed ${count} times in known data breaches. Do not use it.`
                };
            }
        }
        return { status: "secure", message: "This password has not been found in any known breaches." };
    } catch (e) {
        throw new Error(`Failed to check breach database: ${e.message}`);
    }
}
