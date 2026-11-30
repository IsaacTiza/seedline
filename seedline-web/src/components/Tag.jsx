const CLS = {
  'Ready+Green': 'tag-lime',
  Ready: 'tag-ready',
  'Green-not-bankable': 'tag-amber',
  'Needs support': 'tag-orange',
};

export default function Tag({ segment }) {
  return <span className={`tag ${CLS[segment] || 'tag-ready'}`}>{segment}</span>;
}
