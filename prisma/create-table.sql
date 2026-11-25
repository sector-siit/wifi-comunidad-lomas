-- Estructura equivalente a las migraciones de prisma/migrations. La vía recomendada
-- es `pnpm db:deploy`; si se usa este archivo, no quedará historial de Prisma.
CREATE TABLE IF NOT EXISTS `WifiComunidad-Registro` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nombre` VARCHAR(191) NOT NULL,
    `apellido` VARCHAR(191) NOT NULL,
    `documento` VARCHAR(191) NOT NULL,
    `celular` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `sitioid` VARCHAR(191) NOT NULL,
    `apMac` VARCHAR(191) NOT NULL,
    `deviceMac` VARCHAR(191) NOT NULL,
    `ssid` VARCHAR(191) NOT NULL,
    `redirectUrl` VARCHAR(191) NULL DEFAULT '/',
    `unifiTimestamp` BIGINT NULL,
    `authorized` BOOLEAN NOT NULL DEFAULT false,
    `tiempo` INTEGER NOT NULL DEFAULT 60,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `tipoDocumento` VARCHAR(191) NOT NULL DEFAULT 'dni',
    PRIMARY KEY (`id`),
    INDEX `WifiComunidadRegistro_documento_idx` (`documento`),
    INDEX `WifiComunidadRegistro_deviceMac_idx` (`deviceMac`),
    INDEX `WifiComunidadRegistro_sitioid_idx` (`sitioid`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
