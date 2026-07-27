import InfoTip from './InfoTip';

/**
 * Section title with an optional info tip beside it.
 */
export default function SectionHeading({
  title,
  infoLabel,
  info,
  className = '',
  as: Tag = 'h2',
}) {
  return (
    <div className={`abby-patch__section-heading ${className}`.trim()}>
      <Tag className="abby-patch__section-title">{title}</Tag>
      {info ? <InfoTip label={infoLabel || `About ${title}`}>{info}</InfoTip> : null}
    </div>
  );
}
