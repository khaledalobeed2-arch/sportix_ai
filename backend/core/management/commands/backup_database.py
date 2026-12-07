import os
import sqlite3
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connections
from django.utils import timezone


class Command(BaseCommand):
    help = "Create a consistent SQLite database backup in the configured backup directory"

    def add_arguments(self, parser):
        parser.add_argument("--output", help="Backup filename (must be a filename, not a path)")

    def handle(self, *args, **options):
        connection = connections["default"]
        if connection.vendor != "sqlite":
            raise CommandError(
                "This command supports SQLite only. Use pg_dump/pg_restore for PostgreSQL databases."
            )

        database_path = Path(connection.settings_dict["NAME"])
        if not database_path.is_file():
            raise CommandError("The configured SQLite database is not a file-backed database.")

        backup_dir = Path(settings.DATABASE_BACKUP_DIR).expanduser().resolve()
        backup_dir.mkdir(parents=True, exist_ok=True)
        filename = options["output"] or (
            f"sportix-{timezone.now().strftime('%Y%m%d-%H%M%S')}.sqlite3"
        )
        if Path(filename).name != filename or not filename.endswith(".sqlite3"):
            raise CommandError("Output must be a .sqlite3 filename without a directory path.")

        destination = (backup_dir / filename).resolve()
        if destination.parent != backup_dir:
            raise CommandError("Backup output must remain inside the configured backup directory.")
        if destination.exists():
            raise CommandError(f"Backup already exists: {destination.name}")

        temporary = backup_dir / f".{filename}.{os.getpid()}.tmp"
        try:
            connection.ensure_connection()
            target = sqlite3.connect(str(temporary))
            try:
                connection.connection.backup(target)
                result = target.execute("PRAGMA integrity_check").fetchone()
                if not result or result[0] != "ok":
                    raise CommandError("SQLite integrity check failed; backup was not saved.")
            finally:
                target.close()
            temporary.replace(destination)
        finally:
            if temporary.exists():
                temporary.unlink()

        self.stdout.write(self.style.SUCCESS(f"Database backup created: {destination}"))
        self.stdout.write(
            "Uploaded media files are not included; back up MEDIA_ROOT separately."
        )
