export function menuSearchItems(scope='Semester 3'){
 return [
 ['Overview','Home dashboard videos feed','#view=overview'],
 ['Library','Subjects syllabus Excel PDF study materials','#view=library&collection='+encodeURIComponent(scope)],
 ['Reading queue','Continue reading resume books PDFs','#view=continue'],
 ['Bookshelf','My books book collection','#view=reading'],
 ['Routine','Schedule timetable shared work Drive assignments labs','#view=routine'],
 ['Assignments','Homework tasks deadlines','#view=assignments'],
 ['Connected folders','Sources files add folder','#view=sources'],
 ['Study planner','Plan days workload revision schedule','#view=planner'],
 ['Focus room','Timer pomodoro study session','#view=focus'],
 ['Your progress','Insights charts statistics histogram','#view=insights'],
 ['Accessibility','Text size higher contrast larger controls reduce motion','#view=settings&section=accessibility'],
 ['Settings & backup','Preferences theme dark light appearance export restore','#view=settings'],
 ['Skills & career','Programming interview roadmap learning checklist','#view=library&book=W09&collection=Personal%20growth']
 ].map(([title,detail,url])=>({title,detail,kind:'Menu',url}));
}
