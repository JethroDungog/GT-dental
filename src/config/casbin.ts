import { newEnforcer, Enforcer } from 'casbin';
import * as path from 'path';

let _enforcer: Enforcer | null = null;

/**
 * Returns the singleton Casbin enforcer instance.
 * Lazily initialised on first call.
 */
export async function getEnforcer(): Promise<Enforcer> {
  if (_enforcer) return _enforcer;

  const modelPath = path.resolve(__dirname, 'casbin/model.conf');
  const policyPath = path.resolve(__dirname, 'casbin/policy.csv');

  _enforcer = await newEnforcer(modelPath, policyPath);
  console.log('✅ Casbin enforcer initialised');
  return _enforcer;
}

/**
 * Check if a given role is permitted to perform an action on a resource.
 */
export async function can(
  role: string,
  resource: string,
  action: string
): Promise<boolean> {
  const enforcer = await getEnforcer();
  return enforcer.enforce(role, resource, action);
}
