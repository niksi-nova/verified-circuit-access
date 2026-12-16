import { describe, expect, it } from "vitest";
import { parseLessonCommand } from "./voiceCommands";

describe("lesson voice commands", () => {
  it.each([
    ["please pause.", "pause"], ["continue", "play"], ["slow down", "slower"], ["Faster!", "faster"],
    ["ಮುಂದುವರಿಸಿ", "play"], ["ವಿರಾಮ ನೀಡಿ", "pause"], ["ನಿಧಾನವಾಗಿ ಓದಿ", "slower"],
    ["ವೇಗ ಹೆಚ್ಚಿಸಿ", "faster"], ["ಮುಂದಿನ ಭಾಗ", "next"], ["ಮತ್ತೆ ಓದಿ", "repeat"],
    ["ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ", "stop-listening"],
  ])("%s maps to %s", (text, command) => expect(parseLessonCommand(text)).toBe(command));
  it("ignores arbitrary narration and questions", () => {
    expect(parseLessonCommand("What happens if I pause here?")).toBeNull();
    expect(parseLessonCommand("Current continues through the resistor.")).toBeNull();
  });
});
