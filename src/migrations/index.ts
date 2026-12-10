import * as migration_20261022_200610_initial from './20261022_200610_initial';
import * as migration_20261022_202442_project_page from './20261022_202442_project_page';
import * as migration_20261022_213141_team_page from './20261022_213141_team_page';
import * as migration_20261023_133245_person_page from './20261023_133245_person_page';
import * as migration_20261025_113213_i18n from './20261025_113213_i18n';
import * as migration_20261025_123453_promo_video from './20261025_123453_promo_video';
import * as migration_20261025_214945_issue_link from './20261025_214945_issue_link';
import * as migration_20261026_074330_pages_admin from './20261026_074330_pages_admin';
import * as migration_20261026_163402_hotspots_optional from './20261026_163402_hotspots_optional';
import * as migration_20261028_210247_promo_options from './20261028_210247_promo_options';
import * as migration_20261102_200136_spec_compliance from './20261102_200136_spec_compliance';
import * as migration_20261102_221628_home_show_name from './20261102_221628_home_show_name';
import * as migration_20261105_225500_product_design_publish from './20261105_225500_product_design_publish';
import * as migration_20261107_192830_personal_data_law from './20261107_192830_personal_data_law';
import * as migration_20261108_120000_align_project_schema from './20261108_120000_align_project_schema';
import * as migration_20261112_215326_site_settings_tabs_slide_names from './20261112_215326_site_settings_tabs_slide_names';
import * as migration_20261112_222002_promo_background from './20261112_222002_promo_background';
import * as migration_20261120_192136_media_tags from './20261120_192136_media_tags';
import * as migration_20261208_202042_promo_videos from './20261208_202042_promo_videos';
import * as migration_20261210_185335_site_logos from './20261210_185335_site_logos';

export const migrations = [
  {
    up: migration_20261022_200610_initial.up,
    down: migration_20261022_200610_initial.down,
    name: '20261022_200610_initial',
  },
  {
    up: migration_20261022_202442_project_page.up,
    down: migration_20261022_202442_project_page.down,
    name: '20261022_202442_project_page',
  },
  {
    up: migration_20261022_213141_team_page.up,
    down: migration_20261022_213141_team_page.down,
    name: '20261022_213141_team_page',
  },
  {
    up: migration_20261023_133245_person_page.up,
    down: migration_20261023_133245_person_page.down,
    name: '20261023_133245_person_page',
  },
  {
    up: migration_20261025_113213_i18n.up,
    down: migration_20261025_113213_i18n.down,
    name: '20261025_113213_i18n',
  },
  {
    up: migration_20261025_123453_promo_video.up,
    down: migration_20261025_123453_promo_video.down,
    name: '20261025_123453_promo_video',
  },
  {
    up: migration_20261025_214945_issue_link.up,
    down: migration_20261025_214945_issue_link.down,
    name: '20261025_214945_issue_link',
  },
  {
    up: migration_20261026_074330_pages_admin.up,
    down: migration_20261026_074330_pages_admin.down,
    name: '20261026_074330_pages_admin',
  },
  {
    up: migration_20261026_163402_hotspots_optional.up,
    down: migration_20261026_163402_hotspots_optional.down,
    name: '20261026_163402_hotspots_optional',
  },
  {
    up: migration_20261028_210247_promo_options.up,
    down: migration_20261028_210247_promo_options.down,
    name: '20261028_210247_promo_options',
  },
  {
    up: migration_20261102_200136_spec_compliance.up,
    down: migration_20261102_200136_spec_compliance.down,
    name: '20261102_200136_spec_compliance',
  },
  {
    up: migration_20261102_221628_home_show_name.up,
    down: migration_20261102_221628_home_show_name.down,
    name: '20261102_221628_home_show_name',
  },
  {
    up: migration_20261105_225500_product_design_publish.up,
    down: migration_20261105_225500_product_design_publish.down,
    name: '20261105_225500_product_design_publish',
  },
  {
    up: migration_20261107_192830_personal_data_law.up,
    down: migration_20261107_192830_personal_data_law.down,
    name: '20261107_192830_personal_data_law',
  },
  {
    up: migration_20261108_120000_align_project_schema.up,
    down: migration_20261108_120000_align_project_schema.down,
    name: '20261108_120000_align_project_schema',
  },
  {
    up: migration_20261112_215326_site_settings_tabs_slide_names.up,
    down: migration_20261112_215326_site_settings_tabs_slide_names.down,
    name: '20261112_215326_site_settings_tabs_slide_names',
  },
  {
    up: migration_20261112_222002_promo_background.up,
    down: migration_20261112_222002_promo_background.down,
    name: '20261112_222002_promo_background',
  },
  {
    up: migration_20261120_192136_media_tags.up,
    down: migration_20261120_192136_media_tags.down,
    name: '20261120_192136_media_tags',
  },
  {
    up: migration_20261208_202042_promo_videos.up,
    down: migration_20261208_202042_promo_videos.down,
    name: '20261208_202042_promo_videos',
  },
  {
    up: migration_20261210_185335_site_logos.up,
    down: migration_20261210_185335_site_logos.down,
    name: '20261210_185335_site_logos',
  },
];
