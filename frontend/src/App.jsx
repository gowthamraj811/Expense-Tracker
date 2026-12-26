
import { useState, useEffect } from 'react'
import axios from 'axios'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import './App.css'

const API_URL = 'https://expense-tracker-backend-1s7n.onrender.com/api/expenses'

const chartColors = [
  '#2563eb',
  '#16a34a',
  '#f59e0b',
  '#dc2626',
  '#8b5cf6',
  '#0891b2',
  '#64748b'
]

function getMonthKey(dateValue) {
  const date = new Date(dateValue)

  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

function App() {
  const [transactions, setTransactions] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('All')

  const [selectedMonth, setSelectedMonth] = useState(
    getMonthKey(new Date())
  )

  const initialFormData = {
    title: '',
    type: 'Expense',
    amount: '',
    category: 'Food',
    date: new Date().toISOString().split('T')[0],
    description: ''
  }

  const [formData, setFormData] = useState(initialFormData)

  // Fetch transactions from MongoDB
  const fetchTransactions = async () => {
    try {
      setError('')
      const response = await axios.get(API_URL)
      setTransactions(response.data.data || [])
    } catch (error) {
      setError('Unable to load transactions. Check backend server.')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTransactions()
  }, [])

  // Filter transactions by selected month
  const monthlyTransactions = transactions.filter(item => {
    return getMonthKey(item.date) === selectedMonth
  })

  // Calculate monthly totals
  const totalIncome = monthlyTransactions
    .filter(item => item.type === 'Income')
    .reduce((total, item) => total + Number(item.amount), 0)

  const totalExpenses = monthlyTransactions
    .filter(item => item.type === 'Expense')
    .reduce((total, item) => total + Number(item.amount), 0)

  const balance = totalIncome - totalExpenses

  // Search and Type Filter
  const filteredTransactions = monthlyTransactions.filter(item => {
    const matchesSearch = (item.title || '')
      .toLowerCase()
      .includes(searchTerm.toLowerCase())

    const matchesType =
      filterType === 'All' || item.type === filterType

    return matchesSearch && matchesType
  })

  // Income vs Expense Chart Data
  const comparisonData = [
    { name: 'Income', amount: totalIncome },
    { name: 'Expense', amount: totalExpenses }
  ]

  // Category-wise Expense Chart Data
  const categoryData = Object.values(
    monthlyTransactions
      .filter(item => item.type === 'Expense')
      .reduce((acc, item) => {
        const category = item.category || 'Other'

        if (!acc[category]) {
          acc[category] = {
            name: category,
            amount: 0
          }
        }

        acc[category].amount += Number(item.amount)
        return acc
      }, {})
  )

  // CSV Export
  function exportToCSV() {
    if (transactions.length === 0) {
      alert('No transactions available to export!')
      return
    }

    const headers = [
      'Title',
      'Type',
      'Category',
      'Amount',
      'Date',
      'Description'
    ]

    const rows = transactions.map(item => [
      item.title || '',
      item.type || '',
      item.category || '',
      item.amount || 0,
      new Date(item.date).toLocaleDateString('en-IN'),
      item.description || ''
    ])

    const csvContent = [
      headers,
      ...rows
    ].map(row =>
      row.map(value =>
        `"${String(value).replace(/"/g, '""')}"`
      ).join(',')
    ).join('\r\n')

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'Expense-Tracker-Report.csv'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)
  }

  // Handle input changes
  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  // Add or Update transaction
  async function handleSubmit(e) {
    e.preventDefault()

    try {
      const transactionData = {
        ...formData,
        amount: Number(formData.amount),
        date: new Date(`${formData.date}T12:00:00`).toISOString()
      }

      if (editingId) {
        await axios.put(`${API_URL}/${editingId}`, transactionData)
        alert('Transaction updated successfully!')
      } else {
        await axios.post(API_URL, transactionData)
        alert('Transaction added successfully!')
      }

      await fetchTransactions()

      setFormData(initialFormData)
      setEditingId(null)
      setShowForm(false)

    } catch (error) {
      console.error(error)
      alert(error.response?.data?.message || 'Operation failed')
    }
  }

  // Edit transaction
  function editTransaction(item) {
    setEditingId(item._id)

    setFormData({
      title: item.title,
      type: item.type,
      amount: item.amount,
      category: item.category,
      date: new Date(item.date).toISOString().split('T')[0],
      description: item.description || ''
    })

    setShowForm(true)
  }

  // Cancel form
  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setFormData(initialFormData)
  }

  // Delete transaction
  async function deleteTransaction(id) {
    const confirmDelete = window.confirm(
      'Are you sure you want to delete this transaction?'
    )

    if (!confirmDelete) return

    try {
      await axios.delete(`${API_URL}/${id}`)
      await fetchTransactions()
      alert('Transaction deleted successfully!')
    } catch (error) {
      console.error(error)
      alert('Failed to delete transaction')
    }
  }

  const selectedMonthLabel = selectedMonth
    ? new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString(
        'en-IN',
        { month: 'long', year: 'numeric' }
      )
    : ''

  return (
    <div className="app">

      {/* Sidebar */}
      <aside className="sidebar">
        <h2>ExpenseTrack</h2>

        <nav>
          <a className="active" href="#">Dashboard</a>
          <a href="#transactions">Transactions</a>
          <a href="#income">Income</a>
          <a href="#expenses">Expenses</a>
          <a href="#reports">Reports</a>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header>
          <div>
            <h1>Dashboard</h1>
            <p>Welcome back! Here's your financial overview.</p>
          </div>

          <div className="header-actions">
            <button onClick={exportToCSV}>
              Export CSV
            </button>

            <button onClick={() => {
              setEditingId(null)
              setFormData(initialFormData)
              setShowForm(true)
            }}>
              + Add Transaction
            </button>
          </div>
        </header>

        {/* Monthly Filter */}
        <section className="month-filter">
          <div>
            <h3>Monthly Report</h3>
            <p>Choose a month to view your financial details.</p>
          </div>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
        </section>

        {/* Summary Cards */}
        <section className="summary">

          <div className="card">
            <p>Total Balance</p>
            <h2>₹{balance.toLocaleString('en-IN')}</h2>
          </div>

          <div className="card" id="income">
            <p>Total Income</p>
            <h2>₹{totalIncome.toLocaleString('en-IN')}</h2>
          </div>

          <div className="card" id="expenses">
            <p>Total Expenses</p>
            <h2>₹{totalExpenses.toLocaleString('en-IN')}</h2>
          </div>

        </section>

        {/* Add / Edit Form */}
        {showForm && (
          <section className="form-container">

            <h2>
              {editingId ? 'Edit Transaction' : 'Add New Transaction'}
            </h2>

            <form onSubmit={handleSubmit}>

              <label>Transaction Title</label>
              <input
                type="text"
                name="title"
                placeholder="Enter title"
                value={formData.title}
                onChange={handleChange}
                required
              />

              <label>Transaction Type</label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
              >
                <option value="Expense">Expense</option>
                <option value="Income">Income</option>
              </select>

              <label>Category</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              >
                <option value="Food">Food</option>
                <option value="Education">Education</option>
                <option value="Transport">Transport</option>
                <option value="Shopping">Shopping</option>
                <option value="Salary">Salary</option>
                <option value="Health">Health</option>
                <option value="Other">Other</option>
              </select>

              <label>Amount</label>
              <input
                type="number"
                name="amount"
                placeholder="Enter amount"
                min="0.01"
                step="0.01"
                value={formData.amount}
                onChange={handleChange}
                required
              />

              <label>Date</label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                required
              />

              <label>Description</label>
              <input
                type="text"
                name="description"
                placeholder="Enter description"
                value={formData.description}
                onChange={handleChange}
              />

              <div className="form-buttons">
                <button type="submit">
                  {editingId ? 'Update Transaction' : 'Save Transaction'}
                </button>

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={cancelForm}
                >
                  Cancel
                </button>
              </div>

            </form>
          </section>
        )}

        {/* Charts Section */}
        <section className="charts-section" id="reports">

          <div className="chart-card">
            <h2>Income vs Expenses - {selectedMonthLabel}</h2>

            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparisonData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="amount"
                  name="Amount (₹)"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card">
            <h2>Category-wise Expenses</h2>

            {categoryData.length === 0 ? (
              <p>No expense data available for this month.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="amount"
                    nameKey="name"
                    outerRadius={95}
                    label
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={chartColors[index % chartColors.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

        </section>

        {/* Transactions */}
        <section className="transactions" id="transactions">

          <h2>Transactions - {selectedMonthLabel}</h2>

          <div className="filter-container">

            <input
              type="text"
              placeholder="Search transaction..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="All">All Transactions</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
            </select>

          </div>

          {loading ? (
            <p>Loading transactions...</p>
          ) : error ? (
            <p>{error}</p>
          ) : monthlyTransactions.length === 0 ? (
            <p>No transactions found for {selectedMonthLabel}.</p>
          ) : filteredTransactions.length === 0 ? (
            <p>No matching transactions found.</p>
          ) : (
            filteredTransactions.map(item => (
              <div className="transaction" key={item._id}>

                <div>
                  <strong>{item.title}</strong>
                  <p>
                    {new Date(item.date).toLocaleDateString('en-IN')}
                  </p>
                  <small>{item.category}</small>
                </div>

                <div>
                  <strong className={item.type.toLowerCase()}>
                    {item.type === 'Income' ? '+' : '-'} ₹
                    {Number(item.amount).toLocaleString('en-IN')}
                  </strong>

                  <button
                    className="edit-btn"
                    onClick={() => editTransaction(item)}
                  >
                    Edit
                  </button>

                  <button
                    className="delete-btn"
                    onClick={() => deleteTransaction(item._id)}
                  >
                    Delete
                  </button>
                </div>

              </div>
            ))
          )}

        </section>

      </main>
    </div>
  )
}

export default App
