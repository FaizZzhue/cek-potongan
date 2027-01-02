import { describe, expect, it } from "vitest";
import { INITIAL_FLIP_STATE, onFlipClick, onFlipPointerEnter, onFlipPointerLeave } from "../../src/components/landing/flip-state.js";
import { COMPARISON_SCENARIOS, formatIndonesianInteger } from "../../src/components/landing/landing-data.js";

describe("landing flip card state machine", () => {
  it("toggles cleanly on touch tap without hover interference", () => {
    const afterEnter = onFlipPointerEnter(INITIAL_FLIP_STATE, "touch");
    expect(afterEnter.isFlipped).toBe(false);

    const afterTap1 = onFlipClick(afterEnter);
    expect(afterTap1.isFlipped).toBe(true);

    const afterLeave = onFlipPointerLeave(afterTap1, "touch");
    expect(afterLeave.isFlipped).toBe(true);

    const afterTap2 = onFlipClick(afterLeave);
    expect(afterTap2.isFlipped).toBe(false);
  });

  it("opens on mouse hover and closes cleanly on mouse leave", () => {
    const hovered = onFlipPointerEnter(INITIAL_FLIP_STATE, "mouse");
    expect(hovered).toEqual({ isFlipped: true, openedByHover: true });

    const left = onFlipPointerLeave(hovered, "mouse");
    expect(left).toEqual({ isFlipped: false, openedByHover: false });
  });

  it("does not clash when a mouse user clicks while hovering", () => {
    const hovered = onFlipPointerEnter(INITIAL_FLIP_STATE, "mouse");
    const clickedToClose = onFlipClick(hovered);
    expect(clickedToClose).toEqual({ isFlipped: false, openedByHover: false });

    const clickedToPin = onFlipClick(clickedToClose);
    expect(clickedToPin).toEqual({ isFlipped: true, openedByHover: false });

    const leftAfterPin = onFlipPointerLeave(clickedToPin, "mouse");
    expect(leftAfterPin.isFlipped).toBe(true);
  });
});

describe("landing synthetic comparison math and formatting", () => {
  it("formats rupiah integers with Indonesian dot separator", () => {
    expect(formatIndonesianInteger(12000)).toBe("12.000");
    expect(formatIndonesianInteger(136750)).toBe("136.750");
    expect(formatIndonesianInteger(142750)).toBe("142.750");
    expect(formatIndonesianInteger(6000)).toBe("6.000");
  });

  it("keeps both synthetic Rp150.000 scenarios internally consistent", () => {
    const charged = COMPARISON_SCENARIOS.charged;
    const expected = COMPARISON_SCENARIOS.expected;
    expect(charged.receivedRupiah + charged.adminRupiah + charged.processRupiah).toBe(150000);
    expect(expected.receivedRupiah + expected.adminRupiah + expected.processRupiah).toBe(150000);
    expect(expected.receivedRupiah - charged.receivedRupiah).toBe(6000);
  });
});
