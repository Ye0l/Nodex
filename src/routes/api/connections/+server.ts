import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { RequestEvent } from './$types';

export async function GET({ url }: RequestEvent) {
	try {
		const canvasId = url.searchParams.get('canvas_id');
		let result;
		
		if (canvasId) {
			result = await db.query('SELECT * FROM connections WHERE canvas_id = $1 ORDER BY created_at ASC', [canvasId]);
		} else {
			result = await db.query('SELECT * FROM connections ORDER BY created_at ASC');
		}
		
		return json(result.rows);
	} catch (e) {
		console.error('Error fetching connections:', e);
		return json({ error: 'Failed to fetch connections' }, { status: 500 });
	}
}

export async function POST({ request }: RequestEvent) {
	try {
		const { canvas_id, source_node_id, source_port, target_node_id, target_port } = await request.json();
		
		const result = await db.query(
			'INSERT INTO connections (canvas_id, source_node_id, source_port, target_node_id, target_port) VALUES ($1, $2, $3, $4, $5) RETURNING *',
			[canvas_id, source_node_id, source_port, target_node_id, target_port]
		);
		
		return json(result.rows[0]);
	} catch (e) {
		console.error('Error creating connection:', e);
		return json({ error: 'Failed to create connection' }, { status: 500 });
	}
}
