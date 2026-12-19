export function ContactFooter({
  name,
  contactEmail,
  phone,
}: {
  name: string;
  contactEmail: string;
  phone: string | null;
}) {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-gutter-sm px-gutter-lg py-gutter-lg">
        <p className="font-display text-title-lg text-ink">OpenChurch</p>
        <p className="min-w-0 break-words text-body-sm text-ink-2">{name}</p>
        <p className="min-w-0 break-all text-body-sm text-ink-2">
          <a href={`mailto:${contactEmail}`} className="hover:text-primary">
            {contactEmail}
          </a>
        </p>
        {phone ? (
          <p className="min-w-0 break-words text-body-sm text-ink-2">
            <a href={`tel:${phone.replace(/\s/g, '')}`} className="hover:text-primary">
              {phone}
            </a>
          </p>
        ) : null}
        <p className="text-body-sm text-ink-2">
          Las ofrendas se organizan por sede; próximamente podrás conocer cada una desde su página.
        </p>
      </div>
    </footer>
  );
}
