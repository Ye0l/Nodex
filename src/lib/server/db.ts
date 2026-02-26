import pkg from 'pg';
const { Pool } = pkg;
import { env } from '$env/dynamic/private';

if (!env.DATABASE_URL) {
	throw new Error('DATABASE_URL is not set in environment variables');
}

export const db = new Pool({
	connectionString: env.DATABASE_URL
});
