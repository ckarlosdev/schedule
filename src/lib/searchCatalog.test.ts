import { describe, expect, it } from 'vitest'
import { makeEmployee, makeJob } from '../test/factories'
import { SEARCH_RESULT_LIMIT, matchActiveEmployees, searchCatalog } from './searchCatalog'

const jobs = [
  makeJob({ jobsId: 1, number: '2402', name: 'Oak Plaza' }),
  makeJob({ jobsId: 2, number: '2410', name: 'Smith Residence' }),
  makeJob({ jobsId: 3, number: '1240', name: 'River Barn' }),
  makeJob({ jobsId: 4, number: '3100', name: 'Goldsmith Garage' }),
  makeJob({ jobsId: 5, number: '2405', name: 'Hill Deck' }),
  makeJob({ jobsId: 6, number: '9000', name: 'Office 240 Remodel' }),
  makeJob({ jobsId: 7, number: '5000', name: 'Pine Court', address: '240 Smith Street' }),
]

const employees = [
  makeEmployee({ employeesId: 1, firstName: 'John', lastName: 'Smith', legalName: 'HM Brandt LLC' }),
  makeEmployee({ employeesId: 2, firstName: 'Smithy', lastName: 'Jones', legalName: 'HM Brandt LLC' }),
  makeEmployee({ employeesId: 3, firstName: 'Ann', lastName: 'Smith', status: 'Terminated' }),
  makeEmployee({ employeesId: 4, firstName: 'Paula', lastName: 'Reed', legalName: 'Smith Contracting LLC' }),
  makeEmployee({ employeesId: 5, firstName: 'Austin', lastName: 'Brandt', legalName: 'HM Brandt LLC' }),
  makeEmployee({ employeesId: 6, firstName: 'Mark', lastName: 'Lee', employeeNumber: '2400' }),
]

function ids(items: readonly ({ jobsId: number } | { employeesId: number })[]): number[] {
  return items.map((item) => ('jobsId' in item ? item.jobsId : item.employeesId))
}

describe('searchCatalog', () => {
  describe('Unified search suggestions', () => {
    it('Searching by job number: "240" suggests the jobs whose number contains "240"', () => {
      const result = searchCatalog('240', jobs, employees)

      expect(ids(result.jobs)).toEqual([1, 3, 5, 6])
      expect(result.jobs.filter((job) => job.number.includes('240')).map((job) => job.number)).toEqual([
        '2402',
        '1240',
        '2405',
      ])
    })

    it('Searching by job number: matches neither the job address nor the employee number', () => {
      const result = searchCatalog('240', jobs, employees)

      expect(ids(result.jobs)).not.toContain(7)
      expect(result.employees).toEqual([])
    })

    it('Searching by name: "smith" suggests jobs whose name contains "smith" and active employees whose name contains "smith"', () => {
      const result = searchCatalog('smith', jobs, employees)

      expect(result.jobs.map((job) => job.name)).toEqual(['Smith Residence', 'Goldsmith Garage'])
      expect(result.employees.map((employee) => `${employee.firstName} ${employee.lastName}`)).toEqual([
        'John Smith',
        'Smithy Jones',
      ])
    })

    it('Searching by name: a terminated employee named Smith is not suggested', () => {
      const result = searchCatalog('smith', jobs, employees)

      expect(ids(result.employees)).not.toContain(3)
    })

    it('Searching by name: legalName (the employing company) is never matched', () => {
      expect(ids(searchCatalog('smith', jobs, employees).employees)).not.toContain(4)
      expect(searchCatalog('HM Brandt LLC', jobs, employees).employees).toEqual([])
      expect(searchCatalog('llc', jobs, employees).employees).toEqual([])
      expect(searchCatalog('contracting', jobs, employees).employees).toEqual([])
    })

    it('matches employees on first name, last name and the full name "First Last"', () => {
      expect(ids(searchCatalog('austin', jobs, employees).employees)).toEqual([5])
      expect(ids(searchCatalog('brandt', jobs, employees).employees)).toEqual([5])
      expect(ids(searchCatalog('austin brandt', jobs, employees).employees)).toEqual([5])
      expect(ids(searchCatalog('tin bra', jobs, employees).employees)).toEqual([5])
    })

    it('ignores case', () => {
      for (const query of ['SMITH', 'Smith', 'sMiTh']) {
        const result = searchCatalog(query, jobs, employees)
        expect(ids(result.jobs)).toEqual([2, 4])
        expect(ids(result.employees)).toEqual([1, 2])
      }
      expect(ids(searchCatalog('AUSTIN BRANDT', jobs, employees).employees)).toEqual([5])
    })

    it('trims the query and collapses inner whitespace', () => {
      expect(ids(searchCatalog('  austin    brandt  ', jobs, employees).employees)).toEqual([5])
      expect(ids(searchCatalog('\t240\n', jobs, employees).jobs)).toEqual([1, 3, 5, 6])
    })

    it('No matches: text that matches no job and no active employee gives two empty groups', () => {
      expect(searchCatalog('zzzz', jobs, employees)).toEqual({ jobs: [], employees: [] })
    })

    it('No matches: a name that only matches a terminated employee gives no employee suggestions', () => {
      expect(searchCatalog('ann', jobs, employees)).toEqual({ jobs: [], employees: [] })
    })

    it.each(['', '   ', '\t\n'])('returns no suggestions for the blank query %j', (query) => {
      expect(searchCatalog(query, jobs, employees)).toEqual({ jobs: [], employees: [] })
    })

    it('returns at most 5 suggestions per group, in catalog order', () => {
      const manyJobs = Array.from({ length: 8 }, (_, index) =>
        makeJob({ jobsId: index + 1, number: `70${index}`, name: `Lake House ${index}` }),
      )
      const manyEmployees = Array.from({ length: 8 }, (_, index) =>
        makeEmployee({ employeesId: index + 1, firstName: `Lake${index}`, lastName: 'Shore' }),
      )

      const result = searchCatalog('lake', manyJobs, manyEmployees)

      expect(SEARCH_RESULT_LIMIT).toBe(5)
      expect(ids(result.jobs)).toEqual([1, 2, 3, 4, 5])
      expect(ids(result.employees)).toEqual([1, 2, 3, 4, 5])
    })

    it('the cap counts only active employees', () => {
      const staff = [
        ...Array.from({ length: 4 }, (_, index) =>
          makeEmployee({ employeesId: index + 1, firstName: 'Lee', lastName: `Gone${index}`, status: 'Terminated' }),
        ),
        ...Array.from({ length: 6 }, (_, index) =>
          makeEmployee({ employeesId: index + 11, firstName: 'Lee', lastName: `Here${index}` }),
        ),
      ]

      expect(ids(searchCatalog('lee', [], staff).employees)).toEqual([11, 12, 13, 14, 15])
    })
  })
})

describe('matchActiveEmployees', () => {
  const staff = [
    makeEmployee({ employeesId: 1, firstName: 'Mark', lastName: 'Lee' }),
    makeEmployee({ employeesId: 2, firstName: 'Ann', lastName: 'Marsh' }),
    makeEmployee({ employeesId: 3, firstName: 'Omar', lastName: 'Diaz', status: 'Terminated' }),
    makeEmployee({ employeesId: 4, firstName: 'Mark', lastName: 'Adams' }),
    makeEmployee({ employeesId: 5, firstName: 'Bea', lastName: 'Cole', legalName: 'Marigold Contracting LLC' }),
    makeEmployee({ employeesId: 6, firstName: 'Ann', lastName: 'Baker' }),
    makeEmployee({ employeesId: 7, firstName: 'Zoe', lastName: 'Quinn', status: 'Terminated' }),
    makeEmployee({ employeesId: 8, firstName: 'Tamara', lastName: 'Young' }),
  ]

  describe('Identify the user on first visit', () => {
    it('First visit: a blank query lists every Active employee, sorted by first name then last name', () => {
      for (const query of ['', '   ', '\t\n']) {
        expect(ids(matchActiveEmployees(query, staff))).toEqual([6, 2, 5, 4, 1, 8])
      }
    })

    it('First visit: lists only employees with status "Active"', () => {
      const result = matchActiveEmployees('', staff)
      expect(result.every((employee) => employee.status === 'Active')).toBe(true)
      expect(ids(result)).not.toContain(3)
      expect(ids(result)).not.toContain(7)
    })

    it('Searching the picker: "mar" lists only active employees whose first or last name contains "mar", ignoring case', () => {
      // Omar Diaz (Terminated) contains "mar" but is not Active; Marigold is only in legalName.
      expect(ids(matchActiveEmployees('mar', staff))).toEqual([2, 4, 1, 8])
      expect(ids(matchActiveEmployees('MAR', staff))).toEqual([2, 4, 1, 8])
      expect(ids(matchActiveEmployees('mAr', staff))).toEqual([2, 4, 1, 8])
    })
  })

  it('matches on first name, last name and the full name "First Last", case-insensitive', () => {
    expect(ids(matchActiveEmployees('tamara', staff))).toEqual([8])
    expect(ids(matchActiveEmployees('YOUNG', staff))).toEqual([8])
    expect(ids(matchActiveEmployees('Tamara Young', staff))).toEqual([8])
    expect(ids(matchActiveEmployees('ra yo', staff))).toEqual([8])
    expect(ids(matchActiveEmployees('  tamara    young ', staff))).toEqual([8])
  })

  it('never matches legalName (the employing company)', () => {
    expect(matchActiveEmployees('marigold', staff)).toEqual([])
    expect(matchActiveEmployees('contracting', staff)).toEqual([])
    expect(matchActiveEmployees('HM Brandt LLC', staff)).toEqual([])
  })

  it('returns an empty list when nothing matches', () => {
    expect(matchActiveEmployees('zzzz', staff)).toEqual([])
    // Only a Terminated employee matches.
    expect(matchActiveEmployees('omar', staff)).toEqual([])
  })

  it('has no cap (unlike searchCatalog)', () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      makeEmployee({ employeesId: index + 1, firstName: 'Lee', lastName: `Shore${String(index).padStart(2, '0')}` }),
    )
    expect(matchActiveEmployees('lee', many)).toHaveLength(12)
    expect(matchActiveEmployees('', many)).toHaveLength(12)
  })

  it('sorts by first name, then by last name, whatever the catalog order', () => {
    const unordered = [
      makeEmployee({ employeesId: 1, firstName: 'Carl', lastName: 'Zed' }),
      makeEmployee({ employeesId: 2, firstName: 'Bob', lastName: 'Young' }),
      makeEmployee({ employeesId: 3, firstName: 'Carl', lastName: 'Abel' }),
      makeEmployee({ employeesId: 4, firstName: 'Abe', lastName: 'Xu' }),
      makeEmployee({ employeesId: 5, firstName: 'Bob', lastName: 'Adler' }),
    ]
    expect(
      matchActiveEmployees('', unordered).map((employee) => `${employee.firstName} ${employee.lastName}`),
    ).toEqual(['Abe Xu', 'Bob Adler', 'Bob Young', 'Carl Abel', 'Carl Zed'])
  })

  it('does not mutate the catalog it is given', () => {
    const catalog = [...staff]
    matchActiveEmployees('', catalog)
    expect(catalog).toEqual(staff)
  })
})
