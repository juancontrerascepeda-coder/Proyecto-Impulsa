import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { chatMessages, chatSessions, pedagogicalResources, users } from './schema.ts';

export interface CreatePedagogicalResourceInput {
  titulo: string;
  categoria: string;
  modalidad: string;
  nivelLecturaFacil?: string;
  contenido: string;
  fuente?: string;
  isActiveInAi?: boolean;
}

export async function getPedagogicalResourcesByUid(uid: string) {
  try {
    return await db
      .select({
        id: pedagogicalResources.id,
        titulo: pedagogicalResources.titulo,
        categoria: pedagogicalResources.categoria,
        modalidad: pedagogicalResources.modalidad,
        nivelLecturaFacil: pedagogicalResources.nivelLecturaFacil,
        contenido: pedagogicalResources.contenido,
        fuente: pedagogicalResources.fuente,
        isActiveInAi: pedagogicalResources.isActiveInAi,
        createdAt: pedagogicalResources.createdAt,
      })
      .from(pedagogicalResources)
      .innerJoin(users, eq(pedagogicalResources.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(pedagogicalResources.createdAt));
  } catch (error) {
    console.error('Database query getPedagogicalResourcesByUid failed:', error);
    throw new Error('Error al consultar los recursos pedagógicos personalizados.', { cause: error });
  }
}

export async function createPedagogicalResourceForUser(
  userId: number,
  input: CreatePedagogicalResourceInput
) {
  try {
    const result = await db
      .insert(pedagogicalResources)
      .values({
        userId,
        titulo: input.titulo,
        categoria: input.categoria,
        modalidad: input.modalidad,
        nivelLecturaFacil: input.nivelLecturaFacil || 'basico',
        contenido: input.contenido,
        fuente: input.fuente || 'Recurso Personalizado',
        isActiveInAi: input.isActiveInAi ?? true,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database insert createPedagogicalResourceForUser failed:', error);
    throw new Error('Error al guardar el recurso pedagógico en la base de datos.', { cause: error });
  }
}

export async function togglePedagogicalResourceActive(
  userId: number,
  resourceId: number,
  isActiveInAi: boolean
) {
  try {
    const result = await db
      .update(pedagogicalResources)
      .set({ isActiveInAi })
      .where(and(eq(pedagogicalResources.id, resourceId), eq(pedagogicalResources.userId, userId)))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database update togglePedagogicalResourceActive failed:', error);
    throw new Error('Error al actualizar el estado del recurso pedagógico.', { cause: error });
  }
}

export async function deletePedagogicalResource(userId: number, resourceId: number) {
  try {
    const result = await db
      .delete(pedagogicalResources)
      .where(and(eq(pedagogicalResources.id, resourceId), eq(pedagogicalResources.userId, userId)))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database delete deletePedagogicalResource failed:', error);
    throw new Error('Error al eliminar el recurso pedagógico.', { cause: error });
  }
}

export async function getChatSessionsByUid(uid: string) {
  try {
    return await db
      .select({
        id: chatSessions.id,
        title: chatSessions.title,
        modelUsed: chatSessions.modelUsed,
        pedagogicalMode: chatSessions.pedagogicalMode,
        createdAt: chatSessions.createdAt,
      })
      .from(chatSessions)
      .innerJoin(users, eq(chatSessions.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(chatSessions.createdAt));
  } catch (error) {
    console.error('Database query getChatSessionsByUid failed:', error);
    throw new Error('Error al cargar sesiones de tutoría.', { cause: error });
  }
}

export async function createChatSessionForUser(
  userId: number,
  title: string,
  modelUsed: string,
  pedagogicalMode: string
) {
  try {
    const result = await db
      .insert(chatSessions)
      .values({ userId, title, modelUsed, pedagogicalMode })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database insert createChatSessionForUser failed:', error);
    throw new Error('Error al crear sesión de chat.', { cause: error });
  }
}

export async function getMessagesForSession(userId: number, sessionId: number) {
  try {
    const sessionCheck = await db
      .select()
      .from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, userId)));

    if (sessionCheck.length === 0) {
      return [];
    }

    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(chatMessages.createdAt);
  } catch (error) {
    console.error('Database query getMessagesForSession failed:', error);
    throw new Error('Error al cargar los mensajes de la sesión.', { cause: error });
  }
}

export async function appendChatMessage(
  sessionId: number,
  role: 'user' | 'assistant',
  content: string,
  interactiveData?: string,
  modelUsed?: string
) {
  try {
    const result = await db
      .insert(chatMessages)
      .values({
        sessionId,
        role,
        content,
        interactiveData: interactiveData || null,
        modelUsed: modelUsed || null,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database insert appendChatMessage failed:', error);
    throw new Error('Error al guardar mensaje en historial.', { cause: error });
  }
}
