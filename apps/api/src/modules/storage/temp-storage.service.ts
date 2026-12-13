import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAppConfig } from '../../config/app.config.js';

@Injectable()
export class TempStorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TempStorageService.name);
  private readonly config = loadAppConfig();
  private cleanupTimer?: NodeJS.Timeout;

  async onModuleInit(): Promise<void> {
    await fs.mkdir(this.config.tempDir, { recursive: true });
    this.cleanupTimer = setInterval(() => {
      void this.sweepExpiredFiles();
    }, this.config.cleanupIntervalMs);
    this.cleanupTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }

  async createScopedWorkDir(): Promise<string> {
    const safeId = crypto.randomUUID();
    const resolvedRoot = path.resolve(this.config.tempDir);
    const dir = path.resolve(resolvedRoot, safeId);
    if (!dir.startsWith(resolvedRoot + path.sep)) {
      throw new Error('Invalid temporary directory path.');
    }
    await fs.mkdir(dir, { recursive: true });
    return dir;
  }

  async writeTempBuffer(dir: string, ext: string, data: Uint8Array): Promise<string> {
    const resolvedDir = path.resolve(dir);
    const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
    const filePath = path.resolve(resolvedDir, `${crypto.randomUUID()}.${safeExt}`);
    if (!filePath.startsWith(resolvedDir + path.sep)) {
      throw new Error('Path traversal attempt blocked.');
    }
    await fs.writeFile(filePath, data);
    return filePath;
  }

  async cleanupDir(dir: string): Promise<void> {
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch (err) {
      this.logger.warn(`Failed to clean temp dir ${dir}: ${(err as Error).message}`);
    }
  }

  async sweepExpiredFiles(): Promise<number> {
    let removed = 0;
    try {
      const root = path.resolve(this.config.tempDir);
      const entries = await fs.readdir(root, { withFileTypes: true });
      const now = Date.now();
      for (const entry of entries) {
        const target = path.join(root, entry.name);
        try {
          const stat = await fs.stat(target);
          if (now - stat.mtimeMs > this.config.tempFileTtlMs) {
            await fs.rm(target, { recursive: true, force: true });
            removed++;
          }
        } catch {
          // ignore race condition on already removed entry
        }
      }
      if (removed > 0) {
        this.logger.log(`Fallback temp cleanup removed ${removed} expired item(s).`);
      }
    } catch {
      // temp root may not exist yet
    }
    return removed;
  }
}
