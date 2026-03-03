const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const SALT_LENGTH = 16;
const ITERATIONS = 100000;
const KEY_LENGTH = 32;

class Security {
    /**
     * Derives a key from a password and salt.
     */
    static async deriveKey(password, salt) {
        return new Promise((resolve, reject) => {
            crypto.pbkdf2(password, salt, ITERATIONS, KEY_LENGTH, 'sha256', (err, key) => {
                if (err) reject(err);
                else resolve(key);
            });
        });
    }

    /**
     * Encrypts text using a master password.
     */
    static async encrypt(text, masterPassword) {
        const salt = crypto.randomBytes(SALT_LENGTH);
        const iv = crypto.randomBytes(IV_LENGTH);
        const key = await this.deriveKey(masterPassword, salt);

        const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');

        const authTag = cipher.getAuthTag().toString('hex');

        // Store salt, iv, authTag alongside the encrypted data
        return `${salt.toString('hex')}:${iv.toString('hex')}:${authTag}:${encrypted}`;
    }

    /**
     * Decrypts text using a master password.
     */
    static async decrypt(combined, masterPassword) {
        try {
            const [saltHex, ivHex, authTagHex, encrypted] = combined.split(':');

            const salt = Buffer.from(saltHex, 'hex');
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(authTagHex, 'hex');
            const key = await this.deriveKey(masterPassword, salt);

            const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
            decipher.setAuthTag(authTag);

            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (err) {
            throw new Error('Decryption failed. Incorrect master password?');
        }
    }

    /**
     * Generates a hash to verify the master password without decrypting everything.
     */
    static hashPassword(password, salt = crypto.randomBytes(SALT_LENGTH)) {
        const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
        return `${salt.toString('hex')}:${hash.toString('hex')}`;
    }

    /**
     * Verifies if a password matches a hash.
     */
    static verifyPassword(password, storedHash) {
        const [saltHex, originalHashHex] = storedHash.split(':');
        const salt = Buffer.from(saltHex, 'hex');
        const computedHash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
        return computedHash.toString('hex') === originalHashHex;
    }
}

module.exports = Security;
