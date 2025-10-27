import { getSessionFromRequest } from './auth';
import { getStreamContext } from './stream-context';
import { handlePostRequest } from './handlers/post-handler';
import { handleGetRequest } from './handlers/get-handler';
import { handleDeleteRequest } from './handlers/delete-handler';

export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await getSessionFromRequest(request);

  if (!session?.user) {
    return new Response('Unauthorized: No user session or API key found', {
      status: 401,
    });
  }

  const streamContext = getStreamContext();
  
  return handlePostRequest(request, session, streamContext);
}

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);

  if (!session?.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  return handleGetRequest(request, session);
}

export async function DELETE(request: Request) {
  const session = await getSessionFromRequest(request);

  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  return handleDeleteRequest(request, session);
}