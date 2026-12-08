/** The reading pane with no post open. Hidden below 1024px, where the list stands alone. */
export default function Index() {
  return (
    <div className="flex flex-1 items-center justify-center p-10 text-center text-muted">
      <p>
        Select a post to read it. Press <Key>j</Key> and <Key>k</Key> to move, <Key>Enter</Key> to
        open.
      </p>
    </div>
  )
}

function Key({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-line bg-pane px-1.5 py-0.5 font-mono text-xs text-ink">
      {children}
    </kbd>
  )
}
