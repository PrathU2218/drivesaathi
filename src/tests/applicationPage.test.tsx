// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/state/auth";
import ApplicationPage from "@/app/application/page";

// This test exists specifically because the server-side API/service tests
// (journeyFlow.test.ts etc.) all passed while this bug shipped: they called
// the API layer directly with correct payloads, which never exercised the
// broken client-side wiring where the licence step read vehicleType/rtoId
// from the (empty) Application instead of the onboarding profile. Rendering
// the real page component is what catches that class of bug.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/application",
}));

// The application page is now behind the account gate, so the render has to
// go through a signed-in AuthProvider — same as a real citizen would.
const DEMO_USER = { id: "user-1", email: "demo@example.com", name: "Demo Citizen" };

const PROFILE = {
  sessionId: "s1",
  vehicleType: "motorcycle",
  state: "Gujarat",
  district: "Surat",
  rtoId: "rto-4",
  age: 19,
  createdAt: "",
  updatedAt: "",
};

const RTO = { id: "rto-4", state: "Gujarat", district: "Surat", name: "RTO Surat (GJ-05)", code: "GJ-05" };

const REQUIRED_DOC_IDS = ["doc-identity", "doc-address", "doc-age", "doc-photo"];
const DOCUMENTS = REQUIRED_DOC_IDS.map((id) => ({
  id,
  titleKey: `doc.${id.replace("doc-", "")}.title`,
  whyKey: `doc.${id.replace("doc-", "")}.why`,
  required: true,
  status: "ready",
}));

let application: Record<string, unknown>;
const patchCalls: { url: string; body: unknown }[] = [];

function jsonResponse(body: unknown) {
  return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
}

beforeEach(() => {
  patchCalls.length = 0;
  application = {
    id: "DL-DEMO-1",
    sessionId: "s1",
    userId: DEMO_USER.id,
    journeyType: "NEW_LICENSE",
    state: "APPLICATION_DRAFT",
    documentsReady: [],
    createdAt: "",
    updatedAt: "",
    // vehicleType / rtoId deliberately absent — this is the pre-fix state
    // every fresh application starts in.
  };

  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const u = new URL(url, "http://localhost");
      const method = init?.method ?? "GET";

      if (u.pathname === "/api/auth") {
        return jsonResponse({ user: DEMO_USER, pendingClaim: null });
      }
      if (u.pathname === "/api/applications" && method === "GET") {
        return jsonResponse({ application });
      }
      if (u.pathname === "/api/applications" && method === "PATCH") {
        const body = JSON.parse(String(init?.body));
        patchCalls.push({ url: u.pathname, body });
        if (body.action === "save_draft") {
          application = { ...application, ...body };
        }
        return jsonResponse({ application });
      }
      if (u.pathname === "/api/documents") {
        return jsonResponse({ documents: DOCUMENTS });
      }
      if (u.pathname === "/api/journey") {
        return jsonResponse({ profile: PROFILE });
      }
      if (u.pathname === "/api/rtos" && u.searchParams.get("mode") === "byId") {
        return jsonResponse({ rto: RTO });
      }
      if (u.pathname === "/api/rtos" && u.searchParams.get("mode") === "states") {
        return jsonResponse({ states: ["Gujarat"] });
      }
      if (u.pathname === "/api/rtos" && u.searchParams.get("mode") === "districts") {
        return jsonResponse({ districts: ["Surat"] });
      }
      if (u.pathname === "/api/rtos" && u.searchParams.get("mode") === "rtos") {
        return jsonResponse({ rtos: [RTO] });
      }
      throw new Error(`Unhandled fetch in test: ${method} ${url}`);
    })
  );
});

function renderPage() {
  return render(
    <I18nProvider>
      <AuthProvider>
        <ApplicationPage />
      </AuthProvider>
    </I18nProvider>
  );
}

describe("Application page — licence/location step", () => {
  it("prefills vehicle and RTO from the onboarding profile, and saves the real values (not undefined)", async () => {
    renderPage();

    // Step 1: personal details.
    await screen.findByLabelText(/full name/i);
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/date of birth/i), { target: { value: "2005-07-15" } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: "9876500000" } });
    fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "Demo Road, Surat" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    // Step 2: licence/location should now be visible and pre-filled — not
    // blank, and not requiring the user to re-enter what onboarding already
    // captured.
    const motorcycleOption = await screen.findByRole("button", { name: "Motorcycle" });
    await waitFor(() => expect(motorcycleOption).toHaveAttribute("aria-pressed", "true"));

    const rtoSelect = await screen.findByDisplayValue(RTO.name);
    expect(rtoSelect).toBeInTheDocument();

    // Continue from step 2 — this is the exact action that used to save
    // { vehicleType: undefined, rtoId: undefined }.
    const continueButtons = screen.getAllByRole("button", { name: /continue/i });
    fireEvent.click(continueButtons[continueButtons.length - 1]);

    await waitFor(() => {
      const licenceSave = patchCalls.find(
        (c) => (c.body as { action: string }).action === "save_draft" && "vehicleType" in (c.body as object)
      );
      expect(licenceSave).toBeDefined();
      expect(licenceSave?.body).toMatchObject({ vehicleType: "motorcycle", rtoId: "rto-4" });
    });
  });

  it("rejects a mobile number that isn't 10 digits and doesn't advance to step 2", async () => {
    renderPage();

    await screen.findByLabelText(/full name/i);
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/date of birth/i), { target: { value: "2005-07-15" } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: "12345" } });
    fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "Demo Road, Surat" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(await screen.findByText(/10-digit mobile number/i)).toBeInTheDocument();
    // Still on step 1 — the vehicle picker from step 2 must not have rendered.
    expect(screen.queryByRole("button", { name: "Motorcycle" })).not.toBeInTheDocument();

    // Correcting it to a valid 10-digit number clears the error and advances.
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: "9876500000" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(await screen.findByRole("button", { name: "Motorcycle" })).toBeInTheDocument();
  });

  it("advances from step 1 when Enter is pressed in a field, same as clicking Continue", async () => {
    renderPage();

    await screen.findByLabelText(/full name/i);
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/date of birth/i), { target: { value: "2005-07-15" } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: "9876500000" } });
    fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "Demo Road, Surat" } });

    fireEvent.keyDown(screen.getByLabelText(/mobile number/i), { key: "Enter" });

    expect(await screen.findByRole("button", { name: "Motorcycle" })).toBeInTheDocument();
  });

  it("catches server-side data loss the moment the review step is entered, instead of only at submit", async () => {
    renderPage();

    // Walk through step 1 -> 2 -> 3 normally.
    await screen.findByLabelText(/full name/i);
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/date of birth/i), { target: { value: "2005-07-15" } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: "9876500000" } });
    fireEvent.change(screen.getByLabelText(/address/i), { target: { value: "Demo Road, Surat" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    await screen.findByRole("button", { name: "Motorcycle" });
    fireEvent.click(screen.getAllByRole("button", { name: /continue/i }).pop()!);

    await screen.findByText(/identity & address proof/i);

    // Simulate the exact failure mode reported: the server-side record
    // loses its data between steps (e.g. a restart) while the browser
    // carries on regardless — mimicked here by resetting what the mock
    // server will return for the application from this point on.
    application = { id: "DL-DEMO-1", sessionId: "s1", state: "APPLICATION_DRAFT", documentsReady: [], createdAt: "", updatedAt: "" };

    fireEvent.click(screen.getAllByRole("button", { name: /continue/i }).pop()!);

    // The review screen's own live refresh must surface this immediately —
    // a visible warning and a disabled submit button — rather than letting
    // the citizen click "Submit" and only find out from a server error.
    expect(await screen.findByText(/out of sync/i)).toBeInTheDocument();
    const submitButton = await screen.findByRole("button", { name: /submit demo application/i });
    expect(submitButton).toBeDisabled();
  });
});
