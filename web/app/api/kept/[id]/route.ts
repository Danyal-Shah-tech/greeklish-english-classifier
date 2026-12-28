import { currentUser } from '@/lib/server/auth';
import { drop } from '@/lib/server/kept';
import { fromThisSite } from '@/lib/server/same-origin';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!fromThisSite(request)) return Response.json({ message: 'Open Tonos and delete it from there.' }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ message: 'Sign in first.' }, { status: 401 });
  const gone = await drop(user.id, (await params).id);
  return gone ? new Response(null, { status: 204 }) : Response.json({ message: 'It’s already gone.' }, { status: 404 });
}
