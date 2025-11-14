/**
 * Database Package - Main Export
 * データベースパッケージ - メインエクスポート
 *
 * Exports Prisma client and database helper functions
 */

import { PrismaClient } from "./generated/client";

/**
 * Singleton Prisma Client instance
 * シングルトンのPrismaクライアントインスタンス
 *
 * In development, this prevents multiple instances during hot-reload
 * 開発時にホットリロードで複数インスタンスが作られるのを防ぐ
 */
const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// Re-export Prisma types for convenience
export * from "./generated/client";
