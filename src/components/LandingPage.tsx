interface LandingPageProps {
  onLogin: () => void;
  onSignup: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}

// Rows for the mock app window below. Deliberately mundane household things —
// the point of the picture is "this is what your stuff looks like in here",
// not a feature demo.
const MOCK_ROWS: { name: string; location: string; sub?: string; updated: string; tags: string[] }[] = [
  { name: 'Down jacket', location: 'Hall cupboard', sub: 'Top shelf', updated: '2 days ago', tags: ['camping'] },
  { name: 'Passport', location: 'Study', sub: 'Filing box', updated: '1 week ago', tags: ['documents'] },
  { name: 'Drill + bits', location: 'Garage', sub: 'Shelf 3', updated: '3 weeks ago', tags: ['tools'] },
  { name: 'Tent (3-person)', location: 'Loft', updated: '2 months ago', tags: ['camping'] },
  { name: 'Cast iron pan', location: 'Kitchen', sub: 'Under hob', updated: '4 months ago', tags: [] },
];

const FEATURES: { title: string; body: string }[] = [
  {
    title: 'Where things are, and where they belong',
    body:
      'Every item carries a current location and an intended one. Take something out for use and one tap swaps them, so the list stops claiming it is still in the cupboard while still remembering where it goes back.'
  },
  {
    title: 'Built for the keyboard',
    body:
      'Navigate with j/k, expand with space, edit with e, delete with d. Search from anywhere with /. Nothing here needs a mouse, and the whole shortcut list is one ? away.'
  },
  {
    title: 'Share a list, not an account',
    body:
      'Keep a private inventory of your own and share others with whoever needs them — as an editor who can change things, or a viewer who can only look.'
  },
  {
    title: 'Your data stays yours',
    body:
      'Export everything to CSV or a full JSON backup whenever you like, and import it straight back. There is a dependency-free command-line client too, if you would rather script it.'
  },
  {
    title: 'Nothing disappears by accident',
    body:
      'Deletes go to a recycle bin with an undo popup and a 30-day window, so a mis-tap on a phone is a shrug rather than a loss.'
  },
  {
    title: 'Make it fit your things',
    body:
      'Tags, sublocations, custom fields, configurable columns and saved sorting — so a garage full of tools and a shelf of board games can both make sense.'
  }
];

// The pre-auth front door. Its whole job is to get someone to log in or sign
// up, so both CTAs sit above the fold and again at the bottom; everything in
// between is there to answer "what is this?" for a first-time visitor.
export function LandingPage({ onLogin, onSignup, darkMode, onToggleTheme }: LandingPageProps) {
  const page = darkMode ? 'bg-sepia-950 text-sepia-100' : 'bg-white text-gray-800';
  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const panel = darkMode ? 'bg-sepia-900 border-sepia-700' : 'bg-white border-gray-200';
  const subtlePanel = darkMode ? 'bg-sepia-900' : 'bg-gray-50';

  const primaryCta =
    'px-5 py-2.5 rounded-md font-medium text-white bg-accent hover:bg-accent-hover';
  const secondaryCta = `px-5 py-2.5 rounded-md font-medium border ${
    darkMode
      ? 'border-sepia-600 text-sepia-200 hover:bg-sepia-800'
      : 'border-gray-300 text-gray-700 hover:bg-gray-50'
  }`;

  return (
    <div className={`min-h-screen ${page}`}>
      {/* Header */}
      <header className="max-w-5xl mx-auto w-full px-5 py-5 flex items-center justify-between">
        <span style={{ fontFamily: "'Pacifico', cursive" }} className="text-2xl text-accent">
          inventory
        </span>
        <div className="flex items-center gap-4">
          <button onClick={onToggleTheme} className={`text-sm ${muted} hover:opacity-80`}>
            {darkMode ? 'Light' : 'Dark'}
          </button>
          <button onClick={onLogin} className={`text-sm ${muted} hover:opacity-80`}>
            Log in
          </button>
          <button onClick={onSignup} className="px-4 py-2 rounded-md text-sm font-medium text-white bg-accent hover:bg-accent-hover">
            Sign up
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-5xl mx-auto w-full px-5 pt-10 pb-14 text-center">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-2xl mx-auto">
          Know where your things are.
        </h1>
        <p className={`mt-5 text-lg max-w-2xl mx-auto ${muted}`}>
          A fast, keyboard-driven list of everything you own — what it is, where it lives, where
          it is right now, and who you have shared the list with.
        </p>
        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <button onClick={onSignup} className={primaryCta}>
            Create an account
          </button>
          <button onClick={onLogin} className={secondaryCta}>
            Log in
          </button>
        </div>
        <p className={`mt-4 text-sm ${muted}`}>Free, and your data exports in one click.</p>
      </section>

      {/* App preview — a real-fidelity mock of the item list rather than a
          static image, so it stays sharp at any size and follows the theme. */}
      <section className="max-w-5xl mx-auto w-full px-5 pb-16">
        <div className={`rounded-xl border shadow-lg overflow-hidden ${panel}`}>
          {/* Window chrome */}
          <div className={`flex items-center gap-2 px-4 py-3 border-b ${darkMode ? 'border-sepia-700 bg-sepia-800' : 'border-gray-200 bg-gray-50'}`}>
            <span className="w-3 h-3 rounded-full bg-red-400" />
            <span className="w-3 h-3 rounded-full bg-amber-400" />
            <span className="w-3 h-3 rounded-full bg-green-400" />
            <span className={`ml-3 text-xs ${muted}`}>inventory</span>
          </div>

          <div className="p-4 sm:p-5">
            {/* Fake search bar */}
            <div className={`w-full px-3 py-2 mb-4 rounded border text-sm ${
              darkMode ? 'border-sepia-700 text-sepia-500' : 'border-gray-200 text-gray-400'
            }`}>
              Search 652 items…
            </div>

            {/* Column headers */}
            <div className={`hidden sm:grid grid-cols-[2fr_1.2fr_1fr] gap-4 px-2 pb-2 mb-1 border-b text-[11px] font-semibold uppercase tracking-wide ${
              darkMode ? 'border-sepia-700' : 'border-gray-200'
            }`}>
              <span className={muted}>Name</span>
              <span className="text-accent">Location ▲</span>
              <span className={muted}>Updated</span>
            </div>

            {/* Rows. The first is styled as the selected row, so the accent
                and the left rule read the way they do in the app. */}
            {MOCK_ROWS.map((row, i) => (
              <div
                key={row.name}
                className={`grid grid-cols-1 sm:grid-cols-[2fr_1.2fr_1fr] gap-1 sm:gap-4 items-center px-2 py-2.5 border-l-4 ${
                  i === 0
                    ? 'bg-accent-bg border-accent'
                    : `border-transparent ${darkMode ? '' : ''}`
                }`}
              >
                <span className="font-medium flex items-center gap-2 min-w-0">
                  <span className="truncate">{row.name}</span>
                  {row.tags.map(tag => (
                    <span key={tag} className="px-1.5 py-0.5 rounded text-[11px] bg-accent-bg text-accent-strong shrink-0">
                      {tag}
                    </span>
                  ))}
                </span>
                <span className={`text-sm truncate ${muted}`}>
                  {row.location}
                  {row.sub && <span className="opacity-70"> · {row.sub}</span>}
                </span>
                <span className={`text-sm ${muted}`}>{row.updated}</span>
              </div>
            ))}
          </div>
        </div>
        <p className={`mt-3 text-center text-xs ${muted}`}>
          Light and dark, on the desktop and in your pocket.
        </p>
      </section>

      {/* Features */}
      <section className={`py-16 ${subtlePanel}`}>
        <div className="max-w-5xl mx-auto w-full px-5">
          <h2 className="text-2xl font-semibold text-center mb-10">What it does</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(feature => (
              <div key={feature.title} className={`rounded-lg border p-5 ${panel}`}>
                <h3 className="font-medium mb-2">{feature.title}</h3>
                <p className={`text-sm leading-relaxed ${muted}`}>{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="max-w-3xl mx-auto w-full px-5 py-16 text-center">
        <h2 className="text-2xl sm:text-3xl font-semibold">Start with one shelf.</h2>
        <p className={`mt-3 ${muted}`}>
          Add what is in front of you, and let the rest accumulate. Import a spreadsheet if you
          have already made a start.
        </p>
        <div className="mt-7 flex flex-wrap gap-3 justify-center">
          <button onClick={onSignup} className={primaryCta}>
            Create an account
          </button>
          <button onClick={onLogin} className={secondaryCta}>
            I already have one
          </button>
        </div>
      </section>

      <footer className={`border-t py-8 text-center text-sm ${muted} ${darkMode ? 'border-sepia-800' : 'border-gray-200'}`}>
        <span style={{ fontFamily: "'Pacifico', cursive" }} className="text-accent">inventory</span>
        <span className="mx-2">·</span>
        <a
          href="https://github.com/pjfitzgerald/inventory-api#the-inventory-cli"
          target="_blank"
          rel="noreferrer"
          className="underline hover:opacity-80"
        >
          Command-line client
        </a>
      </footer>
    </div>
  );
}
