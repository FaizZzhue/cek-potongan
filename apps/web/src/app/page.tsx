import { MotionToggleButton } from "@/components/MotionContext";
import { ClosingCtaSection } from "@/components/landing/ClosingCtaSection";
import { FaqChatSection } from "@/components/landing/FaqChatSection";
import { FeeMarqueeSection } from "@/components/landing/FeeMarqueeSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { MoneyComparisonSection } from "@/components/landing/MoneyComparisonSection";
import { StatusFlipSection } from "@/components/landing/StatusFlipSection";
import { StepsPathSection } from "@/components/landing/StepsPathSection";
import { UmkDiscountSection } from "@/components/landing/UmkDiscountSection";

export default function HomePage() {
  return (
    <div className="w-full bg-white text-[var(--color-ink)]">
      <HeroSection />
      <FeeMarqueeSection />
      <MoneyComparisonSection />
      <UmkDiscountSection />
      <StepsPathSection />
      <StatusFlipSection />
      <FaqChatSection />
      <ClosingCtaSection />

      <MotionToggleButton className="fixed right-4 bottom-4 z-40 border-2 border-[var(--color-brand)] shadow-md" />
    </div>
  );
}
