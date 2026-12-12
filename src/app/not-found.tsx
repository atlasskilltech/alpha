import { LinkButton } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="font-metal text-[28vw] leading-none text-white/5 sm:text-[16rem]">404</p>
        <h1 className="-mt-10 font-display text-4xl uppercase text-white sm:text-6xl">Out of bounds</h1>
        <p className="mt-3 text-mute">This page is not on the field.</p>
        <LinkButton href="/" className="mt-8" size="lg">Back to the arena</LinkButton>
      </div>
    </main>
  );
}
