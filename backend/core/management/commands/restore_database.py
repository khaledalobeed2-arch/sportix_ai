import sqlite3
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connections
from django.utils import timezone


class Command(BaseCommand):
    help = "Restore the configured SQLite database from a local backup"

    def add_arguments(self, parser):
        parser.add_argument("backup_name", help="Backup filename in the configured backup directory")
        parser.add_argument(
            "--confirm-restore",
            action="store_true",
            help="Required acknowledgement that the current database will be replaced",
        )

    def handle(self, *args, **options):
        if not options["confirm_restore"]:
            raise CommandError("Restore is destructive. Re-run with --confirm-restore.")

        connection = connections["default"]
        if connection.vendor != "sqlite":
            raise CommandError(
                "This command supports SQLite only. Use pg_dump/pg_restore for PostgreSQL databases."
            )

        backup_dir = Path(settings.DATABASE_BACKUP_DIR).expanduser().resolve()
        backup_name = options["backup_name"]
        if Path(backup_name).name != backup_name or not backup_name.endswith(".sqlite3"):
            raise CommandError("Provide a .sqlite3 backup filename, not a path.")
        backup_path = (backup_dir / backup_name).resolve()
        if backup_path.parent != backup_dir or not backup_path.is_file():
            raise CommandError("Backup file was not found inside the configured backup directory.")

        try:
            source = sqlite3.connect(f"{backup_path.as_uri()}?mode=ro", uri=True)
            try:
                integrity = source.execute("PRAGMA integrity_check").fetchone()
                if not integrity or integrity[0] != "ok":
                    raise CommandError("Backup failed SQLite integrity validation.")
                has_django_tables = source.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name='django_migrations'"
                ).fetchone()
                if not has_django_tables:
                    raise CommandError("Backup does not contain a Django database schema.")
            finally:
                source.close()
        except sqlite3.DatabaseError as error:
            raise CommandError(f"Unable to read backup database: {error}") from error

        timestamp = timezone.now().strftime("%Y%m%d-%H%M%S")
        before_restore_name = f"before-restore-{timestamp}.sqlite3"
        call_command("backup_database", output=before_restore_name, stdout=self.stdout)

        try:
            connection.ensure_connection()
            source = sqlite3.connect(f"{backup_path.as_uri()}?mode=ro", uri=True)
            try:
                source.backup(connection.connection)
                connection.connection.commit()
            finally:
                source.close()
        except sqlite3.DatabaseError as error:
            raise CommandError(f"Database restore failed; pre-restore backup was retained: {error}") from error
        finally:
            connection.close()

        self.stdout.write(
            self.style.SUCCESS(
                f"Database restored from {backup_name}. Pre-restore backup: {before_restore_name}"
            )
        )
        self.stdout.write(
            "Uploaded media files are not included; restore MEDIA_ROOT separately if needed."
        )
