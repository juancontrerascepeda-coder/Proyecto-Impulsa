import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('No se pudo sincronizar el perfil del usuario.', { cause: error });
  }
}

export async function updateUserAccessibilityProfile(uid: string, accessibilityProfile: string) {
  try {
    const result = await db
      .update(users)
      .set({ accessibilityProfile })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database profile update failed:', error);
    throw new Error('No se pudo actualizar el perfil de accesibilidad.', { cause: error });
  }
}

export async function deleteUserByUid(uid: string): Promise<{ deleted: boolean }> {
  try {
    const result = await db.delete(users).where(eq(users.uid, uid)).returning({ id: users.id });
    return { deleted: result.length > 0 };
  } catch (error) {
    console.error('Database user deletion failed:', error);
    throw new Error('No se pudieron eliminar los datos del usuario en el servidor.', { cause: error });
  }
}
