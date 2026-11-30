import { del, get, put, list } from "@vercel/blob";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { StorageProvider, StoredFile, StorageObjectInfo } from "./types";

function sanitizeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

/**
 * Vercel Blob Storage Provider
 * 
 * Implementa o interface StorageProvider com os métodos:
 * - save: upload um blob
 * - read: baixar um blob
 * - delete: remover um blob
 * - exists: verificar existência (não lança erro se não encontrado)
 * - stat: obter metadados (tamanho, contentType)
 * - list: listar blobs com prefixo opcional
 * - resolveUrl: gerar URL para o blob
 */
export class VercelBlobStorageProvider implements StorageProvider {
  async save(input: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folder: string;
    storagePath?: string;
    fileName?: string;
  }): Promise<StoredFile> {
    const safeName = sanitizeName(input.originalName);
    const fileName = input.fileName ?? `${randomUUID()}-${safeName}`;
    const storagePath = (
      input.storagePath ?? `${input.folder}/${fileName}`
    ).replace(/^\/+/, "");

    if (path.posix.basename(storagePath) !== fileName) {
      throw new Error("storagePath fileName mismatch");
    }

    await put(storagePath, input.buffer, {
      access: "private",
      contentType: input.mimeType,
      addRandomSuffix: false,
      allowOverwrite: false,
    });

    return { storagePath, fileName };
  }

  async read(storagePath: string): Promise<Buffer> {
    const result = await get(storagePath, {
      access: "private",
    });

    if (!result || result.statusCode !== 200) {
      throw new Error("Blob not found");
    }

    return Buffer.from(
      await new Response(result.stream!).arrayBuffer()
    );
  }

  async delete(storagePath: string): Promise<void> {
    await del(storagePath);
  }

  /**
   * Verifica se um blob existe sem lançar erro se não encontrado.
   * Usa o get do SDK e verifica o statusCode 200.
   */
  async exists(storagePath: string): Promise<boolean> {
    try {
      const result = await get(storagePath, {
        access: "private",
      });
      return !!(result && result.statusCode === 200);
    } catch {
      return false;
    }
  }

  /**
   * Retorna metadados do blob: tamanho e contentType.
   * Usa o head do SDK para obter metadata do blob.
   * Retorna null se o blob não existir.
   */
  async stat(storagePath: string): Promise<StorageObjectInfo | null> {
    try {
      // Usa get para obter os metadados, já que o head pode ter tipos diferentes
      const result = await get(storagePath, {
        access: "private",
      });
      if (!result || result.statusCode !== 200) return null;
      // O resultado do get inclui headers com content-length e content-type
      const headers = result.headers;
      const size = Number(headers?.get("content-length") ?? "0");
      const contentType = headers?.get("content-type") ?? undefined;
      return { storagePath, size, contentType };
    } catch {
      return null;
    }
  }

  /**
   * Lista os blobs em um prefixo opcional.
   * Retorna um array de caminhos (strings) dos blobs encontrados.
   */
  async list(prefix?: string): Promise<string[]> {
    const options: Parameters<typeof list>[0] = {};
    if (prefix) {
      options.prefix = prefix;
    }
    const items = await list(options);
    // O SDK retorna um array de strings ou um objeto estruturado dependendo das opções
    // Normalmente retorna caminhos relativos
    if (Array.isArray(items)) {
      return items;
    }
    // Se for um objeto com blobs, extrair os caminhos
    if (items && typeof items === 'object') {
      const blobData = items as { blobs?: Array<{ pathname?: string; name?: string }> };
      const blobs = blobData.blobs || [];
      if (Array.isArray(blobs)) {
        return blobs.map((b) => (b.pathname || b.name || String(b)).trim());
      }
    }
    return [];
  }

  resolveUrl(storagePath: string): string {
    return `/api/files/${storagePath
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;
  }
}