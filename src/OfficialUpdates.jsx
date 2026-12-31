import React, { useState } from 'react';
import { officialUpdates, recentOfficialUpdates, nextOfficialUpdateLimit } from './officialUpdates.js';
import UpdateDescription from './UpdateDescription.jsx';
import EmptyState from './EmptyState.jsx';

export default function OfficialUpdatesFeed({ Icon }) {
 const [limit, setLimit] = useState(3);
 const updates = recentOfficialUpdates(officialUpdates);
 return (
  <section className="panel official-feed">
   <div className="panel-heading">
    <div>
     <h2>What's new in Electricity Bill Tracker</h2>
     <p className="muted">Website improvements and announcements from the developer.</p>
    </div>
    <span className="official-label"><Icon name="book" size={16} /> Official</span>
   </div>
   <div className="official-notice">
    <Icon name="bell" size={17} />
    <span>These updates are published by the website maintainer and are the same for all users.</span>
   </div>
   <div className="official-list">
    {updates.slice(0, limit).map((u, i) => (
     <article className="official-entry" key={u.id}>
      <div className="official-marker">
       <Icon name={u.category === 'Account' ? 'settings' : 'book'} size={19} />
      </div>
      <div className="official-body">
       <div className="official-meta">
        <time dateTime={u.date}>
         {new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(u.date + 'T00:00:00Z'))}
        </time>
        <span className="official-category">{u.category}</span>
        {i === 0 && <span className="official-latest">Latest</span>}
       </div>
       <h3>{u.title}</h3>
       <UpdateDescription text={u.notes} />
       {u.url && /^https?:\/\//i.test(u.url) && <a href={u.url} target="_blank" rel="noreferrer">Learn more ↗</a>}
      </div>
     </article>
    ))}
    {!updates.length && (
     <EmptyState
      kind="updates"
      title="No announcements published yet."
      description="Product updates and release notes will appear here."
      compact
     />
    )}
   </div>
   {updates.length > 3 && (
    <div className="official-more">
     <button type="button" className="outline" onClick={() => setLimit(nextOfficialUpdateLimit(limit, updates.length))}>
      {limit < updates.length ? 'Show more' : 'Show less'}
     </button>
    </div>
   )}
  </section>
 );
}
