async function getSearchKeywordsSub() {
  const res = await fetch('https://businessprofileperformance.googleapis.com/$discovery/rest?version=v1');
  const data = await res.json();
  const sk = data.resources?.locations?.resources?.searchkeywords;
  console.log('SK RESOURCES:', Object.keys(sk?.resources || {}));
  for (const [rName, rDef] of Object.entries(sk?.resources || {})) {
    console.log(`SUB: ${rName}, METHODS:`, Object.keys(rDef.methods || {}));
    for (const [mName, mDef] of Object.entries(rDef.methods || {})) {
      console.log(`  - ${mName}: HTTP ${mDef.httpMethod} ${mDef.path}`);
      console.log('    PARAMS:', Object.keys(mDef.parameters || {}));
      for (const [pName, pDef] of Object.entries(mDef.parameters || {})) {
        console.log(`      * ${pName}: type=${pDef.type}`);
      }
    }
  }
}

getSearchKeywordsSub();
