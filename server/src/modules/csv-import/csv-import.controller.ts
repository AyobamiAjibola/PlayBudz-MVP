import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import { CsvImportService } from './csv-import.service';

@Controller('csv-import')
export class CsvImportController {
  constructor(private readonly csvImportService: CsvImportService) {}

  @Post('validate')
  @UseInterceptors(FileInterceptor('file'))
  validate(@UploadedFile() file: Express.Multer.File) {
    return this.csvImportService.validate(file);
  }
}
