export default function StudyMaterialTabs({active,onSelectPdfs,onSelectPractice,className=''}){
 return <div className={'material-mode-tabs drawer-mode-tabs '+className} role='tablist' aria-label='Study material type'>
  <button type='button' role='tab' aria-selected={active==='pdfs'} className={active==='pdfs'?'active':''} onClick={active==='pdfs'?undefined:onSelectPdfs}>PDFs</button>
  <button type='button' role='tab' aria-selected={active==='practice'} className={active==='practice'?'active':''} onClick={active==='practice'?undefined:onSelectPractice}>Mock test</button>
 </div>;
}
