import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'
import { migrateSQLRowIDs } from '@payloadcms/db-d1-sqlite/migration-utils'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await migrateSQLRowIDs({ db, plan: {
    "createStatements": [
      "CREATE TABLE `__payload_rows_1` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`keyword` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `pages`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_3` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`keyword` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_5` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`created_at` text,\n\t`expires_at` text NOT NULL,\n\t`refresh_count` numeric,\n\t`refreshed_at` text,\n\t`label` text,\n\t`type` text,\n\t`metadata` text,\n\t`_uuid` text NOT NULL,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_7` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`slug` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `seo_settings`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_9` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`slug` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `seo_settings`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_11` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`slug_pattern` text NOT NULL,\n\t`priority` numeric NOT NULL,\n\t`changefreq` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `seo_settings`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_13` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`executed_at` text NOT NULL,\n\t`completed_at` text NOT NULL,\n\t`task_slug` text NOT NULL,\n\t`task_i_d` text NOT NULL,\n\t`input` text NOT NULL,\n\t`output` text,\n\t`state` text NOT NULL,\n\t`error` text,\n\t`parent_task_slug` text,\n\t`parent_task_i_d` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `payload_jobs`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_15` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`link_type` text DEFAULT 'reference',\n\t`link_new_tab` integer,\n\t`link_url` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `header`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_17` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`link_type` text DEFAULT 'reference',\n\t`link_new_tab` integer,\n\t`link_url` text,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `footer`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_19` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `socials_connections`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_21` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `socials_connections`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_23` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `socials_connections`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_25` (\n\t`_order` integer NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL,\n\t`_uuid` text,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `socials_connections`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_27` (\n\t`link_label` text NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`_locale` text NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `__payload_rows_15`(`id`) ON UPDATE no action ON DELETE cascade\n);\n",
      "CREATE TABLE `__payload_rows_29` (\n\t`link_label` text NOT NULL,\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`_locale` text NOT NULL,\n\t`_parent_id` integer NOT NULL,\n\tFOREIGN KEY (`_parent_id`) REFERENCES `__payload_rows_17`(`id`) ON UPDATE no action ON DELETE cascade\n);\n"
    ],
    "dialect": "sqlite",
    "idType": "number",
    "indexStatements": [
      "CREATE INDEX `pages_focus_keywords_order_idx` ON `pages_focus_keywords` (`_order`);",
      "CREATE INDEX `pages_focus_keywords_parent_id_idx` ON `pages_focus_keywords` (`_parent_id`);",
      "CREATE UNIQUE INDEX `pages_focus_keywords_parent_uuid_idx` ON `pages_focus_keywords` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `posts_focus_keywords_order_idx` ON `posts_focus_keywords` (`_order`);",
      "CREATE INDEX `posts_focus_keywords_parent_id_idx` ON `posts_focus_keywords` (`_parent_id`);",
      "CREATE UNIQUE INDEX `posts_focus_keywords_parent_uuid_idx` ON `posts_focus_keywords` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `users_sessions_order_idx` ON `users_sessions` (`_order`);",
      "CREATE INDEX `users_sessions_parent_id_idx` ON `users_sessions` (`_parent_id`);",
      "CREATE UNIQUE INDEX `users_sessions_parent_uuid_idx` ON `users_sessions` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `seo_settings_ignored_slugs_order_idx` ON `seo_settings_ignored_slugs` (`_order`);",
      "CREATE INDEX `seo_settings_ignored_slugs_parent_id_idx` ON `seo_settings_ignored_slugs` (`_parent_id`);",
      "CREATE UNIQUE INDEX `seo_settings_ignored_slugs_parent_uuid_idx` ON `seo_settings_ignored_slugs` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `seo_settings_sitemap_excluded_slugs_order_idx` ON `seo_settings_sitemap_excluded_slugs` (`_order`);",
      "CREATE INDEX `seo_settings_sitemap_excluded_slugs_parent_id_idx` ON `seo_settings_sitemap_excluded_slugs` (`_parent_id`);",
      "CREATE UNIQUE INDEX `seo_settings_sitemap_excluded_slugs_parent_uuid_idx` ON `seo_settings_sitemap_excluded_slugs` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `seo_settings_sitemap_priority_overrides_order_idx` ON `seo_settings_sitemap_priority_overrides` (`_order`);",
      "CREATE INDEX `seo_settings_sitemap_priority_overrides_parent_id_idx` ON `seo_settings_sitemap_priority_overrides` (`_parent_id`);",
      "CREATE UNIQUE INDEX `seo_settings_sitemap_priority_overrides_parent_uuid_idx` ON `seo_settings_sitemap_priority_overrides` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `payload_jobs_log_order_idx` ON `payload_jobs_log` (`_order`);",
      "CREATE INDEX `payload_jobs_log_parent_id_idx` ON `payload_jobs_log` (`_parent_id`);",
      "CREATE UNIQUE INDEX `payload_jobs_log_parent_uuid_idx` ON `payload_jobs_log` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `header_nav_items_order_idx` ON `header_nav_items` (`_order`);",
      "CREATE INDEX `header_nav_items_parent_id_idx` ON `header_nav_items` (`_parent_id`);",
      "CREATE UNIQUE INDEX `header_nav_items_parent_uuid_idx` ON `header_nav_items` (`_parent_id`,`_uuid`);",
      "CREATE UNIQUE INDEX `header_nav_items_locales_parent_id_locale_unique` ON `header_nav_items_locales` (`_parent_id`,`_locale`);",
      "CREATE INDEX `footer_nav_items_order_idx` ON `footer_nav_items` (`_order`);",
      "CREATE INDEX `footer_nav_items_parent_id_idx` ON `footer_nav_items` (`_parent_id`);",
      "CREATE UNIQUE INDEX `footer_nav_items_parent_uuid_idx` ON `footer_nav_items` (`_parent_id`,`_uuid`);",
      "CREATE UNIQUE INDEX `footer_nav_items_locales_parent_id_locale_unique` ON `footer_nav_items_locales` (`_parent_id`,`_locale`);",
      "CREATE INDEX `soc_conn_pin_scopes_order_idx` ON `soc_conn_pin_scopes` (`_order`);",
      "CREATE INDEX `soc_conn_pin_scopes_parent_id_idx` ON `soc_conn_pin_scopes` (`_parent_id`);",
      "CREATE UNIQUE INDEX `soc_conn_pin_scopes_parent_uuid_idx` ON `soc_conn_pin_scopes` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `soc_conn_ig_scopes_order_idx` ON `soc_conn_ig_scopes` (`_order`);",
      "CREATE INDEX `soc_conn_ig_scopes_parent_id_idx` ON `soc_conn_ig_scopes` (`_parent_id`);",
      "CREATE UNIQUE INDEX `soc_conn_ig_scopes_parent_uuid_idx` ON `soc_conn_ig_scopes` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `soc_conn_fb_scopes_order_idx` ON `soc_conn_fb_scopes` (`_order`);",
      "CREATE INDEX `soc_conn_fb_scopes_parent_id_idx` ON `soc_conn_fb_scopes` (`_parent_id`);",
      "CREATE UNIQUE INDEX `soc_conn_fb_scopes_parent_uuid_idx` ON `soc_conn_fb_scopes` (`_parent_id`,`_uuid`);",
      "CREATE INDEX `soc_conn_gbp_scopes_order_idx` ON `soc_conn_gbp_scopes` (`_order`);",
      "CREATE INDEX `soc_conn_gbp_scopes_parent_id_idx` ON `soc_conn_gbp_scopes` (`_parent_id`);",
      "CREATE UNIQUE INDEX `soc_conn_gbp_scopes_parent_uuid_idx` ON `soc_conn_gbp_scopes` (`_parent_id`,`_uuid`);"
    ],
    "tables": [
      {
        "name": "pages_focus_keywords",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "keyword",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "pages_focus_keywords",
        "knownIndexes": [
          "pages_focus_keywords_order_idx",
          "pages_focus_keywords_parent_id_idx"
        ],
        "mapping": "__payload_row_map_0",
        "serialColumns": [],
        "temporary": "__payload_rows_1"
      },
      {
        "name": "posts_focus_keywords",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "keyword",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "posts_focus_keywords",
        "knownIndexes": [
          "posts_focus_keywords_order_idx",
          "posts_focus_keywords_parent_id_idx"
        ],
        "mapping": "__payload_row_map_2",
        "serialColumns": [],
        "temporary": "__payload_rows_3"
      },
      {
        "name": "users_sessions",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "created_at",
          "expires_at",
          "refresh_count",
          "refreshed_at",
          "label",
          "type",
          "metadata",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "users_sessions",
        "knownIndexes": [
          "users_sessions_order_idx",
          "users_sessions_parent_id_idx"
        ],
        "mapping": "__payload_row_map_4",
        "serialColumns": [],
        "temporary": "__payload_rows_5"
      },
      {
        "name": "seo_settings_ignored_slugs",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "slug",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "seo_settings_ignored_slugs",
        "knownIndexes": [
          "seo_settings_ignored_slugs_order_idx",
          "seo_settings_ignored_slugs_parent_id_idx"
        ],
        "mapping": "__payload_row_map_6",
        "serialColumns": [],
        "temporary": "__payload_rows_7"
      },
      {
        "name": "seo_settings_sitemap_excluded_slugs",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "slug",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "seo_settings_sitemap_excluded_slugs",
        "knownIndexes": [
          "seo_settings_sitemap_excluded_slugs_order_idx",
          "seo_settings_sitemap_excluded_slugs_parent_id_idx"
        ],
        "mapping": "__payload_row_map_8",
        "serialColumns": [],
        "temporary": "__payload_rows_9"
      },
      {
        "name": "seo_settings_sitemap_priority_overrides",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "slug_pattern",
          "priority",
          "changefreq",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "seo_settings_sitemap_priority_overrides",
        "knownIndexes": [
          "seo_settings_sitemap_priority_overrides_order_idx",
          "seo_settings_sitemap_priority_overrides_parent_id_idx"
        ],
        "mapping": "__payload_row_map_10",
        "serialColumns": [],
        "temporary": "__payload_rows_11"
      },
      {
        "name": "payload_jobs_log",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "executed_at",
          "completed_at",
          "task_slug",
          "task_i_d",
          "input",
          "output",
          "state",
          "error",
          "parent_task_slug",
          "parent_task_i_d",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "payload_jobs_log",
        "knownIndexes": [
          "payload_jobs_log_order_idx",
          "payload_jobs_log_parent_id_idx"
        ],
        "mapping": "__payload_row_map_12",
        "serialColumns": [],
        "temporary": "__payload_rows_13"
      },
      {
        "name": "header_nav_items",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "link_type",
          "link_new_tab",
          "link_url",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "header_nav_items",
        "knownIndexes": [
          "header_nav_items_order_idx",
          "header_nav_items_parent_id_idx"
        ],
        "mapping": "__payload_row_map_14",
        "serialColumns": [],
        "temporary": "__payload_rows_15"
      },
      {
        "name": "footer_nav_items",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "link_type",
          "link_new_tab",
          "link_url",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "footer_nav_items",
        "knownIndexes": [
          "footer_nav_items_order_idx",
          "footer_nav_items_parent_id_idx"
        ],
        "mapping": "__payload_row_map_16",
        "serialColumns": [],
        "temporary": "__payload_rows_17"
      },
      {
        "name": "soc_conn_pin_scopes",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "soc_conn_pin_scopes",
        "knownIndexes": [
          "soc_conn_pin_scopes_order_idx",
          "soc_conn_pin_scopes_parent_id_idx"
        ],
        "mapping": "__payload_row_map_18",
        "serialColumns": [],
        "temporary": "__payload_rows_19"
      },
      {
        "name": "soc_conn_ig_scopes",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "soc_conn_ig_scopes",
        "knownIndexes": [
          "soc_conn_ig_scopes_order_idx",
          "soc_conn_ig_scopes_parent_id_idx"
        ],
        "mapping": "__payload_row_map_20",
        "serialColumns": [],
        "temporary": "__payload_rows_21"
      },
      {
        "name": "soc_conn_fb_scopes",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "soc_conn_fb_scopes",
        "knownIndexes": [
          "soc_conn_fb_scopes_order_idx",
          "soc_conn_fb_scopes_parent_id_idx"
        ],
        "mapping": "__payload_row_map_22",
        "serialColumns": [],
        "temporary": "__payload_rows_23"
      },
      {
        "name": "soc_conn_gbp_scopes",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "integer",
          "oldType": "text"
        },
        "foreignKeys": [],
        "key": "soc_conn_gbp_scopes",
        "knownIndexes": [
          "soc_conn_gbp_scopes_order_idx",
          "soc_conn_gbp_scopes_parent_id_idx"
        ],
        "mapping": "__payload_row_map_24",
        "serialColumns": [],
        "temporary": "__payload_rows_25"
      },
      {
        "name": "header_nav_items_locales",
        "columns": [
          "link_label",
          "id",
          "_locale",
          "_parent_id"
        ],
        "foreignKeys": [
          {
            "column": "_parent_id",
            "target": "header_nav_items"
          }
        ],
        "key": "header_nav_items_locales",
        "knownIndexes": [
          "header_nav_items_locales_parent_id_locale_unique"
        ],
        "mapping": "__payload_row_map_26",
        "serialColumns": [],
        "temporary": "__payload_rows_27"
      },
      {
        "name": "footer_nav_items_locales",
        "columns": [
          "link_label",
          "id",
          "_locale",
          "_parent_id"
        ],
        "foreignKeys": [
          {
            "column": "_parent_id",
            "target": "footer_nav_items"
          }
        ],
        "key": "footer_nav_items_locales",
        "knownIndexes": [
          "footer_nav_items_locales_parent_id_locale_unique"
        ],
        "mapping": "__payload_row_map_28",
        "serialColumns": [],
        "temporary": "__payload_rows_29"
      }
    ]
  } })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
    // Migration code
}
