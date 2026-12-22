export interface UserIdentity {
  fullName?: string | null;
  name?: string | null;
  email?: string | null;
}

function normalizeText(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve o nome de exibição do usuário priorizando o nome do perfil Google
 * e usando o e-mail como fallback.
 */
export function resolveDisplayName(identity: UserIdentity): string {
  return (
    normalizeText(identity.fullName) ??
    normalizeText(identity.name) ??
    normalizeText(identity.email) ??
    'usuário'
  );
}

/**
 * Monta a saudação inicial exibida na tela autenticada.
 */
export function formatUserGreeting(identity: UserIdentity): string {
  return `Olá, ${resolveDisplayName(identity)}`;
}
