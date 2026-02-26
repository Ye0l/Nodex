import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { RequestEvent } from './$types';

export async function GET() {
	try {
		const result = await db.query('SELECT * FROM canvases ORDER BY created_at DESC');
		return json(result.rows);
	} catch (e) {
		console.error('Error fetching canvases:', e);
		return json({ error: 'Failed to fetch canvases' }, { status: 500 });
	}
}

export async function POST({ request }: RequestEvent) {
	try {
		const { name } = await request.json();
		if (!name) return json({ error: 'Name is required' }, { status: 400 });

		const result = await db.query(
			'INSERT INTO canvases (name) VALUES ($1) RETURNING *',
			[name]
		);
		return json(result.rows[0]);
	} catch (e) {
		console.error('Error creating canvas:', e);
		return json({ error: 'Failed to create canvas' }, { status: 500 });
	}
}
