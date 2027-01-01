import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import DashboardNav from "../components/DashboardNav";
import { PrivacyModal, SuccessModal } from "../components/creator/CharacterModals";
import { useAuth } from "../data/AuthContext.jsx";
import {
  addCategory,
  createCharacter,
  loadLibrary,
  saveCharacter,
  uploadImage,
} from "../data/character";
import { readLink } from "../data/exploreLink";
import studioTilt1 from "../assets/creator/studio-tilt-1.webp";
import studioTilt2 from "../assets/creator/studio-tilt-2.webp";
import studioTilt3 from "../assets/creator/studio-tilt-3.webp";

const STUDIO_CARDS = [studioTilt1, studioTilt2, studioTilt3];

// Long enough for a proper origin, short enough to fit the profile card.
const ORIGIN_CHAR_LIMIT = 800;

// A name and a picture make a character worth looking at; everything else
// is worth adding, but not worth being stopped by. Asking for five things
// before anybody sees anything is how a person gives up halfway.
function missingFields(form, cover) {
  const missing = [];
  if (!cover) missing.push("a picture");
  if (!form.name.trim()) missing.push("a name");
  return missing;
}

const Optional = () => (
  <span className="text-base font-medium text-neutral-400">Optional</span>
);

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-24 text-[#9aa3b5]" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="8" r="4.5" />
      <path d="M3.5 21a8.5 8.5 0 0 1 17 0z" />
    </svg>
  );
}

function BackHome() {
  return (
    <Link
      to="/creators-hub"
      className="flex items-center gap-3 font-ui text-lg text-white transition-opacity hover:opacity-80"
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Back home
    </Link>
  );
}

function IdentityStep({ identity, setIdentity, onNext }) {
  return (
    <div className="mx-auto max-w-[740px] px-6 pb-24">
      <div className="rounded-2xl border border-white/10 bg-[#252e40] px-6 py-10 sm:px-12">
        <h1 className="text-center font-ui text-2xl font-bold text-white sm:text-[28px]">
          Every legend starts with an identity.
        </h1>

        <div aria-hidden="true" className="mt-3 flex items-center justify-center gap-1.5">
          <span className="h-1 w-2 rounded-full bg-[#6b8ff5]" />
          <span className="h-1 w-8 rounded-full bg-[#6b8ff5]" />
          <span className="size-1 rounded-full bg-[#6b8ff5]" />
          <span className="size-1 rounded-full bg-[#6b8ff5]" />
        </div>

        <p className="mx-auto mt-5 max-w-[470px] text-center font-ui text-base leading-relaxed text-neutral-200">
          Who are they? Where did they come from? What are they fighting for?
        </p>

        <hr className="my-8 border-white/10" />

        <h2 className="text-center font-ui text-2xl font-bold text-white">Forge Their Identity</h2>

        <label className="sr-only" htmlFor="identity">
          Character identity
        </label>
        <div className="relative mt-6">
          <svg
            viewBox="0 0 24 24"
            className="absolute left-5 top-1/2 size-5 -translate-y-1/2 text-[#6b8ff5]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5M9 13h6M9 17h6" />
          </svg>
          <input
            data-tour="create-identity"
            id="identity"
            value={identity}
            onChange={(event) => setIdentity(event.target.value)}
            placeholder="Sub Xero"
            className="h-[70px] w-full rounded-xl border border-[#6b8ff5] bg-[#2b3547] pl-14 pr-6 font-ui text-lg text-white outline-none placeholder:text-neutral-300 focus:ring-2 focus:ring-[#6b8ff5]"
          />
        </div>

        <div className="mt-8 flex justify-center">
          <button
            data-tour="create-go"
            type="button"
            onClick={onNext}
            className="flex items-center gap-3 rounded-full bg-[#2f86e8] px-10 py-3.5 font-ui text-lg font-bold text-white transition-opacity hover:opacity-90"
          >
            Let’s Go
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <hr className="my-8 border-white/10" />

        <h2 className="text-center font-ui text-2xl font-bold text-white">
          Bring Your Vision to Life
        </h2>

        <Link
          to="/marketplace"
          aria-label="Explore creative services in the Marketplace"
          className="mt-6 block overflow-hidden rounded-xl border border-[#465578] bg-[#252f46] transition-colors hover:border-[#6b8ff5] hover:bg-[#2a3550] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6b8ff5]"
        >
          <div className="px-5 pt-7 sm:px-9 sm:pt-9">
            <p className="font-ui text-sm leading-relaxed text-neutral-200 sm:text-base">
              Your character is only the beginning. Explore creative services from Vanta-verified
              artists and specialists, choose what fits your project, and work directly with the
              right creator to bring your vision to life.
            </p>
            <p className="mt-3 font-ui text-sm font-semibold leading-relaxed text-white sm:text-base">
              Clear services. Defined deliverables. Verified creators. No guesswork, just creative
              work built around your vision.
            </p>
          </div>

          <div aria-hidden="true" className="mt-8 flex items-end justify-center gap-2 px-3 sm:gap-4 sm:px-8">
            {STUDIO_CARDS.map((src) => (
              <img key={src} src={src} alt="" className="block w-[32%] max-w-[190px]" />
            ))}
          </div>
        </Link>
      </div>
    </div>
  );
}

function DetailsStep({ form, setForm, cover, setCover, onSubmit }) {
  const fileRef = useRef(null);
  const linkRef = useRef(null);
  const [linkError, setLinkError] = useState("");
  // Optional, so an empty box is never a mistake.
  const linkTrouble = () => (form.link.trim() && readLink(form.link).error) || "";
  const missing = missingFields(form, cover);
  const field =
    "w-full rounded-xl border border-white/15 bg-[#2b3547] px-6 font-ui text-lg text-white outline-none placeholder:text-neutral-400 focus:border-[#6b8ff5]";

  return (
    <form
      className="mx-auto flex max-w-[1240px] flex-col gap-10 px-6 pb-24 lg:flex-row lg:gap-16"
      onSubmit={(event) => {
        event.preventDefault();
        if (missing.length) return;
        const trouble = linkTrouble();
        setLinkError(trouble);
        if (trouble) linkRef.current?.focus();
        else onSubmit();
      }}
    >
      <div className="flex shrink-0 flex-col items-center gap-5 lg:items-start">
        <div className="relative h-[250px] w-[191px] overflow-hidden rounded-xl bg-white p-1.5 shadow-lg">
          {cover ? (
            <img src={cover} alt="Character cover" className="size-full rounded-lg object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center rounded-lg bg-[#dfe3ea]">
              <PersonIcon />
            </div>
          )}
          <span
            className={`absolute inset-x-0 bottom-6 flex items-center justify-center gap-1.5 font-ui text-sm font-bold ${cover ? "text-white" : "text-[#5b6478]"}`}
          >
            View preview
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z" />
            </svg>
          </span>
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-[205px] items-center justify-center gap-3 rounded-full border-2 border-white py-3 font-ui text-base font-bold text-white hover:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Upload Cover
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // uploaded to storage; the character keeps the address
            if (file) uploadImage(file, "covers").then(setCover).catch(() => {});
            event.target.value = "";
          }}
        />

        <button
          type="button"
          onClick={() => setCover(null)}
          disabled={!cover}
          className="flex w-[160px] items-center justify-center gap-3 rounded-full border-2 border-[#f2415f] py-3 font-ui text-base font-bold text-[#f2415f] hover:bg-[#f2415f]/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Remove
        </button>
      </div>

      <div className="flex-1">
        <label className="mb-3 block font-ui text-xl font-bold text-white" htmlFor="name">
          Character Name
        </label>
        <input
          id="name"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder="Enter character name"
          required
          className={`${field} h-[60px] border-[#6b8ff5] shadow-[0_0_0_4px_rgba(107,143,245,0.15)]`}
        />

        <label className="mb-3 mt-8 block font-ui text-xl font-bold text-white" htmlFor="origin">
          Character Origin <Optional />
        </label>
        <textarea
          id="origin"
          value={form.origin}
          onChange={(event) =>
            setForm({ ...form, origin: event.target.value.slice(0, ORIGIN_CHAR_LIMIT) })
          }
          placeholder="Tell us more of what that inspired your character"
          rows={6}
          maxLength={ORIGIN_CHAR_LIMIT}
          aria-describedby="origin-count"
          className={`${field} py-6 text-center placeholder:text-center`}
        />
        <p
          id="origin-count"
          className={`mt-2 text-right font-ui text-sm ${form.origin.length >= ORIGIN_CHAR_LIMIT ? "text-[#f2415f]" : "text-neutral-400"}`}
        >
          {form.origin.length}/{ORIGIN_CHAR_LIMIT} characters
        </p>

        <div className="mb-3 mt-8 flex items-center justify-between gap-4">
          <label className="block font-ui text-xl font-bold text-white" htmlFor="universe">
            Which universe do they belong to? <Optional />
          </label>
          <span className="rounded-full bg-primary px-3 py-0.5 font-ui text-xs font-bold text-white">
            New
          </span>
        </div>
        <input
          id="universe"
          value={form.universe}
          onChange={(event) => setForm({ ...form, universe: event.target.value })}
          placeholder="e.g. The Vantaverse"
          maxLength={60}
          className={`${field} h-[60px]`}
        />

        <label className="mb-3 mt-8 block font-ui text-xl font-bold text-white" htmlFor="tagline">
          Tagline <Optional />
        </label>
        <input
          id="tagline"
          value={form.tagline}
          onChange={(event) => setForm({ ...form, tagline: event.target.value })}
          placeholder="Enter tagline"
          maxLength={80}
          className={`${field} h-[60px]`}
        />

        <label className="mb-3 mt-8 block font-ui text-xl font-bold text-white" htmlFor="link">
          Where can people find more? <Optional />
        </label>
        {/* Plain text, not type="url": the browser would refuse an address
            typed without https://, which readLink adds. */}
        <input
          ref={linkRef}
          id="link"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={form.link}
          onChange={(event) => {
            setForm({ ...form, link: event.target.value });
            setLinkError("");
          }}
          onBlur={() => setLinkError(linkTrouble())}
          placeholder="https://yoursite.com/your-story"
          aria-invalid={Boolean(linkError)}
          aria-describedby="link-help"
          className={`${field} h-[60px] ${linkError ? "!border-[#ffb4c4] focus:ring-2 focus:ring-[#6b8ff5]" : ""}`}
        />
        {/* Room for two lines on a phone, so an error does not move the button
            out from under a thumb. */}
        <p
          id="link-help"
          role="status"
          className={`mt-2 min-h-10 font-ui text-sm sm:min-h-0 ${linkError ? "text-[#ffb4c4]" : "text-neutral-400"}`}
        >
          {linkError || "Your comic, game, series or shop."}
        </p>

        <label className="mb-3 mt-8 block font-ui text-xl font-bold text-white" htmlFor="creator">
          Creator’s name
        </label>
        <input
          id="creator"
          value={form.creator}
          readOnly
          aria-describedby="creator-note"
          className={`${field} h-[60px] cursor-not-allowed text-neutral-300`}
        />
        <p id="creator-note" className="mt-2 font-ui text-sm text-neutral-400">
          Filled in from your username so every character is credited to you. Change it in{" "}
          <Link to="/settings" className="font-bold text-[#6b8ff5] hover:underline">
            Settings
          </Link>
          .
        </p>

        <div className="mt-10 flex flex-col items-center gap-3">
          <button
            type="submit"
            disabled={missing.length > 0}
            className="flex items-center gap-3 rounded-full bg-gradient-to-r from-[#c2185b] to-[#4f46e5] px-14 py-4 font-ui text-xl font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Add Character
            <span aria-hidden="true">✦</span>
          </button>
          {missing.length > 0 && (
            <p className="text-center font-ui text-sm text-neutral-400">
              Still needed: {missing.join(", ")}.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

export default function CreateCharacter() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Named already, on the page an ad opened. Not asked twice.
  const named = (params.get("name") || "").trim().slice(0, 80);
  const [step, setStep] = useState(named ? "details" : "identity");
  const [identity, setIdentity] = useState(named);
  const [cover, setCover] = useState(null);
  const { user } = useAuth();
  const [form, setForm] = useState(() => ({
    name: named,
    origin: "",
    universe: "",
    tagline: "",
    link: "",
    creator: user?.username || "",
  }));
  const [modal, setModal] = useState(null); // "privacy" | "success"
  const [saving, setSaving] = useState(false);
  // React state arrives a beat too late to stop a second press; the ref does
  // not, and a second press here made a second character.
  const creating = useRef(false);
  const [created, setCreated] = useState(null);
  const [createError, setCreateError] = useState("");

  // The category this character is filed under; falls back to the first one,
  // or a new "My Characters" if the creator has none yet.
  const categoryId = async () => {
    const { categories } = await loadLibrary();
    const wanted = categories.find((category) => category.id === params.get("category"));
    return (wanted || categories[0] || (await addCategory("My Characters"))).id;
  };

  return (
    <div className="min-h-screen bg-[#1b2233]">
      <DashboardNav active="Creators’ Hub" />

      <div className="mx-auto max-w-[1620px] px-6 py-10 lg:px-12">
        <BackHome />
        {createError && (
          <p role="alert" className="mt-4 font-ui text-base text-[#f2415f]">
            {createError}
          </p>
        )}
      </div>

      {step === "identity" ? (
        <IdentityStep
          identity={identity}
          setIdentity={setIdentity}
          onNext={() => {
            // carry the identity over so they don't type the name twice
            setForm((current) => ({ ...current, name: current.name || identity.trim() }));
            setStep("details");
          }}
        />
      ) : (
        <DetailsStep
          form={form}
          setForm={setForm}
          cover={cover}
          setCover={setCover}
          onSubmit={() => setModal("privacy")}
        />
      )}

      <PrivacyModal
        open={modal === "privacy"}
        saving={saving}
        onClose={() => !saving && setModal(null)}
        onSave={async ({ visibility }) => {
          if (creating.current) return;
          creating.current = true;
          setSaving(true);
          try {
            const character = await createCharacter({
              categoryId: await categoryId(),
              name: form.name.trim(),
              universe: form.universe.trim(),
              tagline: form.tagline.trim(),
              origin: form.origin.trim(),
              cover,
              link: form.link.trim() ? readLink(form.link).url : null,
              // In the same request. Publishing used to be a second one, and
              // when only that failed, trying again made a second character.
              isPublic: visibility === "public",
            });
            // Remembered as it now is, so the screen that follows knows
            // whether there is a link to hand over.
            setCreated({ ...character, visibility });
            setModal("success");
          } catch (error) {
            setCreateError(error.message);
            setModal(null);
          } finally {
            creating.current = false;
            setSaving(false);
          }
        }}
      />

      <SuccessModal
        open={modal === "success"}
        character={{
          name: form.name || identity,
          origin: form.origin,
          cover,
          // The real character, so the link it hands over is the real link.
          id: created?.id,
          slug: created?.slug,
          visibility: created?.visibility,
        }}
        // Thrown, not caught: saveCharacter hands back a plain true/false,
        // and the modal is what shows the trouble, since the page behind it
        // is covered.
        onPublish={async () => {
          const saved = await saveCharacter({ ...created, visibility: "public" });
          if (!saved) throw new Error("We couldn't publish that one. Try again?");
          setCreated({ ...created, visibility: "public" });
        }}
        onClose={() => navigate("/creators-hub", { state: { tab: "Character" } })}
        onAddMore={() => navigate(`/creators-hub/character/profile?id=${created?.id}`)}
      />
    </div>
  );
}
