import React from 'react';
export function DateInput({onChange,...props}){return <input {...props} type="date" onInput={onChange} onChange={onChange}/>;}
