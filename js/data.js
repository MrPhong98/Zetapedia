/* Static data: categories + built-in articles used when the Wikipedia API can't be reached */
window.Tera = {
    CATS: [
        {id:'all',   label:'All',         q:'science OR mathematics OR history OR art'},
        {id:'sci',   label:'Science',     q:'science'},
        {id:'math',  label:'Mathematics', q:'mathematics'},
        {id:'phys',  label:'Physics',     q:'physics'},
        {id:'space', label:'Astronomy',   q:'astronomy'},
        {id:'bio',   label:'Biology',     q:'biology'},
        {id:'tech',  label:'Technology',  q:'computer science'},
        {id:'hist',  label:'History',     q:'history'},
        {id:'phil',  label:'Philosophy',  q:'philosophy'},
        {id:'art',   label:'Art',         q:'art'},
        {id:'geo',   label:'Geography',   q:'geography'}
    ],
    /* [category, title, summary] */
    OFFLINE: [
        ['math','Pi','A mathematical constant equal to the ratio of a circle’s circumference to its diameter, about 3.14159.'],
        ['phys','Theory of relativity','Einstein’s theories of space, time and gravity, a foundation of modern physics.'],
        ['bio','DNA','The molecule that carries genetic information in most organisms, shaped as a double helix.'],
        ['space','Black hole','A region of spacetime where gravity is so strong that nothing, not even light, can escape.'],
        ['tech','Algorithm','A finite, well-defined sequence of steps for solving a problem or performing a computation.'],
        ['sci','Scientific method','A process of observing, hypothesizing, testing and verifying to understand the natural world.'],
        ['hist','Industrial Revolution','The shift from hand labor to machine production that began in Britain in the 18th century.'],
        ['phil','Socrates','Ancient Greek philosopher who laid the foundations of Western philosophy through dialogue.'],
        ['art','Leonardo da Vinci','Renaissance painter, inventor and scientist, creator of the Mona Lisa.'],
        ['geo','Mount Everest','Earth’s highest mountain above sea level, in the Himalayas.'],
        ['math','Prime number','A natural number greater than 1 divisible only by 1 and itself.'],
        ['space','Solar System','The Sun and the eight planets and other bodies that orbit it.']
    ]
};

/* "Special Articles" menu in the navbar: exact article title, or a search when unsure */
window.Tera.SPECIAL = [
    {label: 'DOGE',      article: 'Doge (meme)'},
    {label: 'DOGECOIN',  article: 'Dogecoin'},
    {label: 'TOM PEARL', search: 'Tom Pearl'},
    {label: '67',        search: '67 meme'},
    {label: '20/4',      search: '420 cannabis culture'}
];