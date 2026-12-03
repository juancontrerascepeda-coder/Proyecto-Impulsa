import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table linked to Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  accessibilityProfile: text('accessibility_profile').default('lectura_facil').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Custom pedagogical resources used to personalize the AI's responses
export const pedagogicalResources = pgTable('pedagogical_resources', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  titulo: text('titulo').notNull(),
  categoria: text('categoria').notNull(), // 'tiempo' | 'instruccion' | 'tarea' | 'autonomo'
  modalidad: text('modalidad').notNull(), // 'texto' | 'imagen' | 'audio' | 'video'
  nivelLecturaFacil: text('nivel_lectura_facil').default('basico').notNull(), // 'basico' | 'estandar' | 'detallado'
  contenido: text('contenido').notNull(), // Pedagogical instructions / adaptation rules for AI
  fuente: text('fuente').default('Recurso Personalizado').notNull(),
  isActiveInAi: boolean('is_active_in_ai').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Multi-turn chat sessions
export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  modelUsed: text('model_used').default('gemini-4-hydrogen').notNull(),
  pedagogicalMode: text('pedagogical_mode').default('lectura_facil').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Individual messages inside a chat session
export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => chatSessions.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'user' | 'assistant'
  content: text('content').notNull(),
  interactiveData: text('interactive_data'), // JSON string for interactive steps / quiz
  modelUsed: text('model_used'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  pedagogicalResources: many(pedagogicalResources),
  chatSessions: many(chatSessions),
}));

export const pedagogicalResourcesRelations = relations(pedagogicalResources, ({ one }) => ({
  author: one(users, {
    fields: [pedagogicalResources.userId],
    references: [users.id],
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.id],
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  session: one(chatSessions, {
    fields: [chatMessages.sessionId],
    references: [chatSessions.id],
  }),
}));
