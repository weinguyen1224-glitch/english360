import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FileEntity } from "./entities/file.entity";
import { FileRepository } from "./repositories/file.repository";
import { FileService } from "./services/file.service";
import { FileController } from "./controllers/file.controller";
import { ImgBbProvider } from "@common/infrastructure/File/imgBb.provider";
import { GoFileProvider } from "@common/infrastructure/File/goFile.provider";
import { CloudflareR2Provider } from "@common/infrastructure/File/clourflare-r2.provider";

@Module({
  imports: [TypeOrmModule.forFeature([FileEntity])],
  controllers: [FileController],
  providers: [FileService, FileRepository, CloudflareR2Provider],
  exports: [FileService, FileRepository],
})
export class FileModule {}
