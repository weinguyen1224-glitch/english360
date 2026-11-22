import {
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
  RemoveEvent,
  SoftRemoveEvent,
  Repository,
  IsNull,
  Not,
} from "typeorm";
import { BaseEntity } from "../../config/entity/base-entity";

@EventSubscriber()
export class SttSubscriber implements EntitySubscriberInterface<BaseEntity> {
  listenTo() {
    return BaseEntity;
  }

  async beforeInsert(event: InsertEvent<BaseEntity>): Promise<void> {
    const entity = event.entity;

    if (!("stt" in entity)) {
      return;
    }

    const repository = event.manager.getRepository(event.metadata.targetName);

    const queryBuilder = repository.createQueryBuilder("e");
    const result = await queryBuilder
      .select("MAX(e.stt)", "max")
      .withDeleted()
      .getRawOne();

    const maxStt = result ? parseInt(result.max, 10) || 0 : 0;
    entity.stt = maxStt + 1;
  }

  async afterSoftRemove(event: SoftRemoveEvent<BaseEntity>): Promise<void> {
    await this.reorder(event);
  }

  async afterRemove(event: RemoveEvent<BaseEntity>): Promise<void> {
    await this.reorder(event);
  }

  private async reorder(
    event: RemoveEvent<BaseEntity> | SoftRemoveEvent<BaseEntity>,
  ) {
    const repository = event.manager.getRepository(event.metadata.targetName);
    const entity =
      event.entity ??
      (await repository.findOne({
        where: { id: event.entityId },
        withDeleted: true,
      }));
    const deletedStt = entity?.stt;
    if (deletedStt === null || deletedStt === undefined) {
      return;
    }
    if (
      event.metadata.deleteDateColumn &&
      entity[event.metadata.deleteDateColumn.propertyName]
    ) {
      await repository.update(entity.id, { stt: null });
    }
    await repository
      .createQueryBuilder()
      .update()
      .set({
        stt: () => "stt - 1",
      })
      .where("stt > :stt", { stt: deletedStt })

      .andWhere(
        event.metadata.deleteDateColumn
          ? `"${event.metadata.deleteDateColumn.databaseName}" IS NULL`
          : "1=1",
      )
      .execute();
  }
}
