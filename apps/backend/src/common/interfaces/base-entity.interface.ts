export interface BaseEntityInterface {
  id?: string | number;
  ma?: string;
  stt?: number;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  
  beforeInsert?();
}
