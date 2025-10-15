import { pgTable, foreignKey, uuid, timestamp, text, boolean, varchar, json, unique, integer, uniqueIndex, primaryKey } from "drizzle-orm/pg-core"
  import { sql } from "drizzle-orm"




export const suggestion = pgTable("Suggestion", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	documentId: uuid().notNull(),
	documentCreatedAt: timestamp({ mode: 'string' }).notNull(),
	originalText: text().notNull(),
	suggestedText: text().notNull(),
	description: text(),
	isResolved: boolean().default(false).notNull(),
	userId: uuid().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
},
(table) => {
	return {
		suggestionUserIdUserIdFk: foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "Suggestion_userId_User_id_fk"
		}),
		suggestionDocumentIdDocumentCreatedAtDocumentIdCreatedAtF: foreignKey({
			columns: [table.documentId, table.documentCreatedAt],
			foreignColumns: [document.id, document.createdAt],
			name: "Suggestion_documentId_documentCreatedAt_Document_id_createdAt_f"
		}),
	}
});

export const user = pgTable("User", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: varchar({ length: 64 }).notNull(),
	password: varchar({ length: 64 }),
	name: varchar({ length: 128 }),
	mcpModules: json(),
	billingPlan: varchar({ length: 32 }).default('free').notNull(),
	billingStatus: varchar({ length: 32 }).default('active').notNull(),
	telegramId: varchar({ length: 32 }),
});

export const message = pgTable("Message", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	chatId: uuid().notNull(),
	role: varchar().notNull(),
	content: json().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
},
(table) => {
	return {
		messageChatIdChatIdFk: foreignKey({
			columns: [table.chatId],
			foreignColumns: [chat.id],
			name: "Message_chatId_Chat_id_fk"
		}),
	}
});

export const chat = pgTable("Chat", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
	userId: uuid().notNull(),
	title: text().notNull(),
	visibility: varchar().default('private').notNull(),
},
(table) => {
	return {
		chatUserIdUserIdFk: foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "Chat_userId_User_id_fk"
		}),
	}
});

export const messageV2 = pgTable("Message_v2", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	chatId: uuid().notNull(),
	role: varchar().notNull(),
	parts: json().notNull(),
	attachments: json().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
},
(table) => {
	return {
		messageV2ChatIdChatIdFk: foreignKey({
			columns: [table.chatId],
			foreignColumns: [chat.id],
			name: "Message_v2_chatId_Chat_id_fk"
		}),
	}
});

export const stream = pgTable("Stream", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	chatId: uuid().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
},
(table) => {
	return {
		streamChatIdChatIdFk: foreignKey({
			columns: [table.chatId],
			foreignColumns: [chat.id],
			name: "Stream_chatId_Chat_id_fk"
		}),
	}
});

export const magicToken = pgTable("MagicToken", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	token: varchar({ length: 64 }).notNull(),
	email: varchar({ length: 64 }).notNull(),
	expiresAt: timestamp({ mode: 'string' }).notNull(),
	used: boolean().default(false).notNull(),
	createdAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
},
(table) => {
	return {
		magicTokenTokenUnique: unique("MagicToken_token_unique").on(table.token),
	}
});

export const auroraSuggestion = pgTable("AuroraSuggestion", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	title: varchar({ length: 128 }).notNull(),
	label: varchar({ length: 128 }).notNull(),
	action: text().notNull(),
	isActive: boolean().default(true).notNull(),
	order: integer().default(0).notNull(),
	createdAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
});

export const telegramLinkToken = pgTable("TelegramLinkToken", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	token: varchar({ length: 64 }).notNull(),
	userId: uuid().notNull(),
	telegramId: varchar({ length: 32 }),
	expiresAt: timestamp({ mode: 'string' }).notNull(),
	createdAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
	usedAt: timestamp({ mode: 'string' }),
},
(table) => {
	return {
		uniqueActiveUserId: uniqueIndex("unique_active_user_id").using("btree", table.userId.asc().nullsLast()).where(sql`("usedAt" IS NULL)`),
		telegramLinkTokenUserIdUserIdFk: foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "TelegramLinkToken_userId_User_id_fk"
		}),
		telegramLinkTokenTokenUnique: unique("TelegramLinkToken_token_unique").on(table.token),
	}
});

export const room = pgTable("Room", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid().notNull(),
	name: varchar({ length: 128 }).notNull(),
	description: text(),
	icon: varchar({ length: 32 }),
	color: varchar({ length: 16 }),
	createdAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
},
(table) => {
	return {
		roomUserIdUserIdFk: foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "Room_userId_User_id_fk"
		}).onDelete("cascade"),
	}
});

export const roomItem = pgTable("RoomItem", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	resourceType: varchar().notNull(),
	resourceId: varchar({ length: 64 }).notNull(),
	addedAt: timestamp({ mode: 'string' }).defaultNow().notNull(),
	roomId: uuid().notNull(),
},
(table) => {
	return {
		roomItemResourceUnique: uniqueIndex("room_item_resource_unique").using("btree", table.roomId.asc().nullsLast(), table.resourceType.asc().nullsLast(), table.resourceId.asc().nullsLast()),
		roomItemRoomIdRoomIdFk: foreignKey({
			columns: [table.roomId],
			foreignColumns: [room.id],
			name: "RoomItem_roomId_Room_id_fk"
		}).onDelete("cascade"),
	}
});

export const vote = pgTable("Vote", {
	chatId: uuid().notNull(),
	messageId: uuid().notNull(),
	isUpvoted: boolean().notNull(),
},
(table) => {
	return {
		voteChatIdChatIdFk: foreignKey({
			columns: [table.chatId],
			foreignColumns: [chat.id],
			name: "Vote_chatId_Chat_id_fk"
		}),
		voteMessageIdMessageIdFk: foreignKey({
			columns: [table.messageId],
			foreignColumns: [message.id],
			name: "Vote_messageId_Message_id_fk"
		}),
		votePkey: primaryKey({ columns: [table.messageId, table.chatId], name: "Vote_pkey"}),
	}
});

export const voteV2 = pgTable("Vote_v2", {
	chatId: uuid().notNull(),
	messageId: uuid().notNull(),
	isUpvoted: boolean().notNull(),
},
(table) => {
	return {
		voteV2ChatIdChatIdFk: foreignKey({
			columns: [table.chatId],
			foreignColumns: [chat.id],
			name: "Vote_v2_chatId_Chat_id_fk"
		}),
		voteV2MessageIdMessageV2IdFk: foreignKey({
			columns: [table.messageId],
			foreignColumns: [messageV2.id],
			name: "Vote_v2_messageId_Message_v2_id_fk"
		}),
		voteV2ChatIdMessageIdPk: primaryKey({ columns: [table.messageId, table.chatId], name: "Vote_v2_chatId_messageId_pk"}),
	}
});

export const document = pgTable("Document", {
	id: uuid().defaultRandom().notNull(),
	createdAt: timestamp({ mode: 'string' }).notNull(),
	title: text().notNull(),
	content: text(),
	userId: uuid().notNull(),
	text: varchar().default('text').notNull(),
	visibility: varchar().default('private').notNull(),
},
(table) => {
	return {
		documentUserIdUserIdFk: foreignKey({
			columns: [table.userId],
			foreignColumns: [user.id],
			name: "Document_userId_User_id_fk"
		}),
		documentIdCreatedAtPk: primaryKey({ columns: [table.id, table.createdAt], name: "Document_id_createdAt_pk"}),
	}
});