import { FastifyRequest, FastifyReply, RouteHandlerMethod } from 'fastify';
import { can } from '../config/casbin';

/**
 * Factory: creates a Fastify preHandler that enforces Casbin RBAC.
 *
 * Usage in a route:
 *   preHandler: [authenticate, rbac('appointments', 'create')]
 */
export function rbac(resource: string, action: string): RouteHandlerMethod {
  return async function rbacMiddleware(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    const role = request.user?.role;

    if (!role) {
      return reply.status(401).send({ error: 'Unauthenticated' });
    }

    const allowed = await can(role, resource, action);
    if (!allowed) {
      return reply.status(403).send({
        error: `Forbidden: ${role} cannot ${action} on ${resource}`,
      });
    }
  };
}
