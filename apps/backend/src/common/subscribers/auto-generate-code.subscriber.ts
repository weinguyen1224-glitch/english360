import {
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
} from "typeorm";
import { BaseEntity } from "../../config/entity/base-entity";

@EventSubscriber()
export class AutoGenerateCodeSubscriber implements EntitySubscriberInterface<BaseEntity> {
  listenTo() {
    return BaseEntity;
  }

  beforeInsert(event: InsertEvent<BaseEntity>): void {
    const entity = event.entity;
    const prefix = (entity.constructor as { __autoGeneratePrefix?: string })
      .__autoGeneratePrefix;

    if (prefix && !entity.ma) {
      const timestamp = Date.now().toString().slice(-5);
      const random = Math.random().toString(36).substring(2, 5).toUpperCase();
      entity.ma = `${prefix}${timestamp}${random}`;
    }
  }
}
