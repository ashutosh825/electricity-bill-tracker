import React, { useRef, useState } from 'react';
import {
 officialUpdates,
 allOfficialUpdates,
 recentOfficialUpdates,
 nextOfficialUpdateLimit,
 formatVersion,
 isFeatureReleaseVersion
} from './officialUpdates.js';
import UpdateDescription from './UpdateDescription.jsx';
import EmptyState from './EmptyState.jsx';

function formatReleaseDate(date) {
 return new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
 }).format(new Date(date + 'T00:00:00Z'));
}

export default function OfficialUpdatesFeed({ Icon, showAll: controlledShowAll, onShowAllChange }) {
 const [limit, setLimit] = useState(3);
 const [localShowAll, setLocalShowAll] = useState(false);
 const savedScrollRef = useRef(0);
 const showAll = controlledShowAll !== undefined ? controlledShowAll : localShowAll;
 const allUpdates = allOfficialUpdates(officialUpdates);
 const recentUpdates = recentOfficialUpdates(officialUpdates);
 const displayed = showAll ? allUpdates : recentUpdates.slice(0, limit);

 function setShowAll(next) {
  if (next) {
   savedScrollRef.current = window.scrollY;
   if (onShowAllChange) onShowAllChange(true);
   else setLocalShowAll(true);
   window.scrollTo({ top: 0, behavior: 'auto' });
  } else {
   const targetY = savedScrollRef.current || 0;
   if (onShowAllChange) onShowAllChange(false);
   else setLocalShowAll(false);
   requestAnimationFrame(() => window.scrollTo({ top: targetY, behavior: 'auto' }));
  }
 }

 return (
  <section className="panel official-feed">
   <div className="panel-heading official-panel-heading">
    <div>
     <h2>{showAll ? 'Release history' : "What's new in Electricity Bill Tracker"}</h2>
     <p className="muted">
      {showAll
       ? `${allUpdates.length} ${allUpdates.length === 1 ? 'release' : 'releases'} · Newest first`
       : 'Website improvements and announcements from the developer.'}
     </p>
    </div>
    <div className="official-heading-actions">
     {allUpdates.length > 0 && (
      <button
       type="button"
       className="outline official-history-toggle"
       onClick={() => setShowAll(!showAll)}
      >
       <Icon name="book" size={15} />
       {showAll ? 'Back to recent updates' : 'View release history'}
      </button>
     )}
     <span className="official-label"><Icon name="book" size={16} /> Official</span>
    </div>
   </div>
   <div className="official-notice">
    <Icon name="bell" size={17} />
    <span>
     {showAll
      ? 'Complete chronological history of published releases. Versions before v1.8.3 were assigned retrospectively.'
      : 'These updates are published by the website maintainer and are the same for all users.'}
    </span>
   </div>
   <div className="official-list official-view-transition" key={showAll ? 'history' : 'recent'}>
    {displayed.map((u, i) => {
     const versionText = formatVersion(u.version);
     const isFeature = isFeatureReleaseVersion(u.version);
     return (
      <article className="official-entry" key={u.id}>
       <div className="official-marker">
        <Icon name={u.category === 'Account' ? 'settings' : 'book'} size={19} />
       </div>
       <div className="official-body">
        <div className="official-meta">
         <time dateTime={u.date}>{formatReleaseDate(u.date)}</time>
         {versionText && (
          <span className={'official-version' + (isFeature ? ' is-feature' : '')}>
           {versionText}
          </span>
         )}
         <span className="official-category">{u.category}</span>
         {i === 0 && <span className="official-latest">Latest</span>}
        </div>
        <h3>{u.title}</h3>
        <UpdateDescription text={u.notes} />
        {u.url && /^https?:\/\//i.test(u.url) && <a href={u.url} target="_blank" rel="noreferrer">Learn more ↗</a>}
       </div>
      </article>
     );
    })}
    {!displayed.length && (
     <EmptyState
      kind="updates"
      title="No announcements published yet."
      description="Product updates and release notes will appear here."
      compact
     />
    )}
   </div>
   {!showAll && recentUpdates.length > 3 && (
    <div className="official-more">
     <button
      type="button"
      className="outline"
      onClick={() => setLimit(nextOfficialUpdateLimit(limit, recentUpdates.length))}
     >
      {limit < recentUpdates.length ? 'Show more' : 'Show less'}
     </button>
    </div>
   )}
   {showAll && allUpdates.length > 0 && (
    <div className="official-more">
     <button type="button" className="outline" onClick={() => setShowAll(false)}>
      Back to recent updates
     </button>
    </div>
   )}
  </section>
 );
}
