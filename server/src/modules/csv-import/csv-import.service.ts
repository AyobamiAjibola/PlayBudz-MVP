import { BadRequestException, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import type { Express } from 'express';

interface EmployeeRow {
  id: string;
  name: string;
  email: string;
}

@Injectable()
export class CsvImportService {
  validate(file: Express.Multer.File) {
    if (!file?.buffer) {
      throw new BadRequestException('CSV file is required.');
    }

    let records: EmployeeRow[];

    try {
      records = parse(file.buffer.toString('utf8'), {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        trim: true,
      });
    } catch {
      throw new BadRequestException('Invalid CSV format.');
    }

    const requiredFields = ['id', 'name', 'email'];
    const seenIds = new Set<string>();

    const errors: { row: number; message: string }[] = [];

    let validRows = 0;
    let invalidRows = 0;

    records.forEach((record, index) => {
      const rowNumber = index + 2;
      const rowErrors: string[] = [];

      for (const field of requiredFields) {
        if (!record[field as keyof EmployeeRow]?.trim()) {
          rowErrors.push(`${field} is required.`);
        }
      }

      const id = record.id?.trim();

      if (id) {
        if (seenIds.has(id)) {
          rowErrors.push(`Duplicate ID: ${id}`);
        } else {
          seenIds.add(id);
        }
      }

      if (rowErrors.length > 0) {
        invalidRows++;

        for (const message of rowErrors) {
          errors.push({ row: rowNumber, message });
        }
      } else {
        validRows++;
      }
    });

    return {
      success: invalidRows === 0,
      totalRows: records.length,
      validRows,
      invalidRows,
      errors,
    };
  }
}
