import { THEME_INIT_SOURCE } from "@/lib/theme";
import { DISPLAY_SETTINGS_INIT_SOURCE } from "@/lib/displaySettings";
import { READING_FONT_INIT_SOURCE } from "@/lib/audioSettings";

/** Server component: sets data-theme and display-setting attributes
 * before paint to avoid a flash of the wrong appearance. The literal
 * script text is duplicated from the *_INIT_SOURCE constants on purpose
 * (dangerouslySetInnerHTML needs a plain string, not an import
 * reference). */
export function ThemeInitScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: THEME_INIT_SOURCE + DISPLAY_SETTINGS_INIT_SOURCE + READING_FONT_INIT_SOURCE,
      }}
    />
  );
}
