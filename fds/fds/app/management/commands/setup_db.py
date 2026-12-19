from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import connection


class Command(BaseCommand):
    help = 'Deploys DDL, Functions, Procedures, Triggers, Views, and optional DML seed data to PostgreSQL.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--seed',
            action='store_true',
            help='Also execute DML.sql to populate mock users, restaurants, menu items, orders, and reviews.',
        )

    def handle(self, *args, **options):
        queries_dir = Path(__file__).resolve().parents[4] / 'queries'
        scripts = ['DDL.sql', 'Functions.sql', 'Procedures.sql', 'Triggers.sql', 'Views.sql']
        if options['seed']:
            scripts.append('DML.sql')

        with connection.cursor() as cur:
            for script_name in scripts:
                script_path = queries_dir / script_name
                self.stdout.write(f'Executing {script_name}...')
                cur.execute(script_path.read_text(encoding='utf-8'))
                self.stdout.write(self.style.SUCCESS(f'  ✓ {script_name} applied'))

        self.stdout.write(self.style.SUCCESS('Database schema and PL/pgSQL objects are fully up to date!'))
