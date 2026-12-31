import React, { useEffect, useState } from 'react';
import { motionDisabled } from './motion.js';

export default function BackToTop({ hidden = false }) {
 const [visible, setVisible] = useState(false);
 const [modalOpen, setModalOpen] = useState(false);

 useEffect(() => {
  const onScroll = () => setVisible(window.scrollY >= 400);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => window.removeEventListener('scroll', onScroll);
 }, []);

 useEffect(() => {
  const checkDialogs = () => setModalOpen(!!document.querySelector('dialog[open]'));
  checkDialogs();
  const observer = new MutationObserver(checkDialogs);
  observer.observe(document.body, {
   subtree: true,
   attributes: true,
   attributeFilter: ['open'],
   childList: true
  });
  return () => observer.disconnect();
 }, []);

 const show = visible && !modalOpen && !hidden;

 function scrollTop() {
  window.scrollTo({
   top: 0,
   behavior: motionDisabled() ? 'auto' : 'smooth'
  });
 }

 return (
  <button
   type="button"
   className={'back-to-top' + (show ? ' is-visible' : '')}
   aria-label="Back to top"
   aria-hidden={!show}
   tabIndex={show ? 0 : -1}
   onClick={scrollTop}
  >
   <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 19V5" />
    <path d="m5 12 7-7 7 7" />
   </svg>
  </button>
 );
}
