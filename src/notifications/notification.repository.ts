import { Injectable } from '@nestjs/common';
import { AlertLevel, NotificationRecord } from './notification.entity';

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');

export interface NotificationFilter {
  category?: string;
  level?: AlertLevel;
  read?: boolean;
}

export interface NotificationRepository {
  create(notification: NotificationRecord): Promise<NotificationRecord>;
  findAll(filter?: NotificationFilter): Promise<NotificationRecord[]>;
  markAsRead(id: string): Promise<NotificationRecord | null>;
}

@Injectable()
export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly notificationsById = new Map<string, NotificationRecord>();

  async create(notification: NotificationRecord): Promise<NotificationRecord> {
    const record: NotificationRecord = {
      ...notification,
      category: notification.category.trim().toLowerCase(),
    };

    this.notificationsById.set(record.id, record);
    return { ...record };
  }

  async findAll(filter?: NotificationFilter): Promise<NotificationRecord[]> {
    const normalizedCategory = filter?.category?.trim().toLowerCase();

    return Array.from(this.notificationsById.values())
      .filter((record) => {
        if (normalizedCategory && record.category !== normalizedCategory) {
          return false;
        }
        if (filter?.level && record.level !== filter.level) {
          return false;
        }
        if (filter?.read !== undefined && record.read !== filter.read) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((record) => ({ ...record }));
  }

  async markAsRead(id: string): Promise<NotificationRecord | null> {
    const existing = this.notificationsById.get(id);
    if (!existing) {
      return null;
    }

    const updated: NotificationRecord = {
      ...existing,
      read: true,
    };

    this.notificationsById.set(id, updated);
    return { ...updated };
  }
}
