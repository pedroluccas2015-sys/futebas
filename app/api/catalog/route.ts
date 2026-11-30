import {getCatalog} from '../../../lib/catalog.mjs';

export async function GET() {
  const catalog = await getCatalog();
  const unavailable = !catalog.sports.updated_at && !catalog.channels.updated_at;
  return Response.json(catalog, {status:unavailable?503:200,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
