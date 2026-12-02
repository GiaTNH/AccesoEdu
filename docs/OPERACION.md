# Operación y disponibilidad

## Respaldos diarios

Supabase realiza backups administrados según el plan. Además, programa diariamente en un entorno seguro:

```sh
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="accesoedu-$(date +%F).dump"
```

Protege el archivo y su clave fuera del repositorio. Conserva copias según la política institucional.

Para restaurar en una base separada:

```sh
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" accesoedu-AAAA-MM-DD.dump
```

Después de restaurar, verifica usuarios, instituciones, RLS y migraciones antes de apuntar el tráfico.

## Health check

Exponer o monitorear un endpoint HTTPS que consulte disponibilidad de DNS, certificado, página y Supabase. Configura una alerta para 2 comprobaciones fallidas consecutivas y conserva un objetivo mensual de disponibilidad ≥99 %.

## Monitoreo

Supervisa uptime, latencia, errores de Auth, errores PostgreSQL, uso de Storage y consumo de correo. Los fallos se registran sin datos sensibles.
