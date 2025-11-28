import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/context/auth"
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react"

type Flashcard = {
    id: string
    question: string
    answer: string
    needsReview: boolean
    timesReviewed: number
    lastReviewed: string | null
}

export function FlashcardPage() {
    const auth = useAuth()
    const [flashcards, setFlashcards] = useState<Flashcard[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isFlipped, setIsFlipped] = useState(false)
    const [isGenerating, setIsGenerating] = useState(false)
    const [sessionId, setSessionId] = useState<string>("")
    const [showReviewOnly, setShowReviewOnly] = useState(false)

    // Get session ID from localStorage (last uploaded PDF)
    useEffect(() => {
        const userKey = auth.user?.email ? `athena_chats_${auth.user.email}` : `athena_chats_guest`
        const chatsData = localStorage.getItem(userKey)
        if (chatsData) {
            const chats = JSON.parse(chatsData)
            // Find the most recent chat with uploaded files
            for (const chat of chats) {
                if (chat.uploadedFiles && chat.uploadedFiles.length > 0) {
                    setSessionId(chat.uploadedFiles[0].id)
                    break
                }
            }
        }
    }, [auth.user])

    // Auto-generate flashcards when session ID is available
    useEffect(() => {
        if (sessionId && flashcards.length === 0 && !isGenerating) {
            generateFlashcards()
        }
    }, [sessionId])

    const generateFlashcards = async () => {
        if (!sessionId) {
            return
        }

        setIsGenerating(true)
        try {
            const formData = new FormData()
            formData.append('session_id', sessionId)
            formData.append('num_cards', '10')  // Fixed to 10 cards

            const response = await fetch('http://localhost:8000/flashcards/generate', {
                method: 'POST',
                body: formData,
            })

            if (!response.ok) {
                throw new Error('Failed to generate flashcards')
            }

            const result = await response.json()
            setFlashcards(result.flashcards)
            setCurrentIndex(0)
            setIsFlipped(false)
        } catch (error) {
            console.error('Generation error:', error)
            alert('Failed to generate flashcards. Please try again.')
        } finally {
            setIsGenerating(false)
        }
    }

    const handleCardClick = () => {
        setIsFlipped(!isFlipped)
    }

    const nextCard = () => {
        if (currentIndex < filteredCards.length - 1) {
            setCurrentIndex(currentIndex + 1)
            setIsFlipped(false)
        }
    }

    const prevCard = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1)
            setIsFlipped(false)
        }
    }

    const markCard = async (needsReview: boolean) => {
        const card = filteredCards[currentIndex]

        try {
            const formData = new FormData()
            formData.append('session_id', sessionId)
            formData.append('card_id', card.id)
            formData.append('needs_review', String(needsReview))

            await fetch('http://localhost:8000/flashcards/update', {
                method: 'POST',
                body: formData,
            })

            // Update local state
            setFlashcards(prev => prev.map(c =>
                c.id === card.id
                    ? { ...c, needsReview, timesReviewed: c.timesReviewed + 1 }
                    : c
            ))

            // Auto-advance to next card
            if (currentIndex < filteredCards.length - 1) {
                nextCard()
            }
        } catch (error) {
            console.error('Update error:', error)
        }
    }

    const filteredCards = showReviewOnly
        ? flashcards.filter(c => c.needsReview)
        : flashcards

    const currentCard = filteredCards[currentIndex]
    const progress = flashcards.length > 0
        ? Math.round((flashcards.filter(c => !c.needsReview).length / flashcards.length) * 100)
        : 0

    return (
        <div className="min-h-screen bg-black text-white p-6">
            <div className="max-w-4xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-4xl font-bold mb-2">📚 Flashcards</h1>
                    <p className="text-gray-400">Generate and practice flashcards from your PDFs</p>
                </div>

                {flashcards.length === 0 ? (
                    isGenerating ? (
                        <Card className="bg-gray-950 border border-gray-800">
                            <CardContent className="p-12">
                                <div className="flex flex-col items-center justify-center space-y-4">
                                    <RotateCcw className="w-16 h-16 text-blue-500 animate-spin" />
                                    <h3 className="text-2xl font-bold">Generating Flashcards...</h3>
                                    <p className="text-gray-400 text-center">
                                        Creating study flashcards from your PDF using AI
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    ) : !sessionId ? (
                        <Card className="bg-gray-950 border border-gray-800">
                            <CardContent className="p-12">
                                <div className="flex flex-col items-center justify-center space-y-4">
                                    <div className="text-6xl">📄</div>
                                    <h3 className="text-2xl font-bold">No PDF Found</h3>
                                    <p className="text-gray-400 text-center">
                                        Please upload a PDF in the Chat page first, then return here to generate flashcards.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    ) : null
                ) : (
                    <div className="space-y-6">
                        {/* Progress Bar */}
                        <div className="bg-gray-900 p-4 rounded-lg">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-medium">Progress</span>
                                <span className="text-sm text-gray-400">{progress}% Mastered</span>
                            </div>
                            <div className="w-full bg-gray-800 rounded-full h-2">
                                <div
                                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <div className="flex gap-2 mt-3">
                                <Button
                                    onClick={() => setShowReviewOnly(!showReviewOnly)}
                                    variant="outline"
                                    size="sm"
                                    className={`transition-all duration-200 ${showReviewOnly
                                        ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-900/20"
                                        : "border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 hover:bg-gray-800/50"
                                        }`}
                                >
                                    {showReviewOnly ? "Show All" : "Review Only"}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setFlashcards([])
                                        setCurrentIndex(0)
                                    }}
                                    variant="outline"
                                    size="sm"
                                >
                                    New Set
                                </Button>
                            </div>
                        </div>

                        {/* Flashcard */}
                        {currentCard && (
                            <div className="space-y-4">
                                <div className="text-center text-gray-400 text-sm">
                                    Card {currentIndex + 1} of {filteredCards.length}
                                </div>

                                <div
                                    onClick={handleCardClick}
                                    className="relative h-96 cursor-pointer perspective-1000"
                                >
                                    <div className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                                        {/* Front (Question) */}
                                        <div className="absolute w-full h-full backface-hidden">
                                            <Card className="w-full h-full bg-gradient-to-br from-gray-900 to-gray-950 border-gray-800 flex items-center justify-center p-8 shadow-2xl">
                                                <div className="text-center">
                                                    <div className="text-sm font-medium text-blue-400 mb-4 uppercase tracking-wider">Question</div>
                                                    <div className="text-2xl font-medium text-gray-100">{currentCard.question}</div>
                                                    <div className="text-sm text-gray-500 mt-8 animate-pulse">Click to reveal answer</div>
                                                </div>
                                            </Card>
                                        </div>

                                        {/* Back (Answer) */}
                                        <div className="absolute w-full h-full backface-hidden rotate-y-180">
                                            <Card className="w-full h-full bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800 flex items-center justify-center p-8 shadow-2xl">
                                                <div className="text-center">
                                                    <div className="text-sm font-medium text-purple-400 mb-4 uppercase tracking-wider">Answer</div>
                                                    <div className="text-xl text-gray-200 leading-relaxed">{currentCard.answer}</div>
                                                </div>
                                            </Card>
                                        </div>
                                    </div>
                                </div>

                                {/* Controls */}
                                <div className="flex justify-between items-center">
                                    <Button
                                        onClick={prevCard}
                                        disabled={currentIndex === 0}
                                        variant="outline"
                                        className="border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 hover:bg-gray-800/50 transition-all"
                                    >
                                        <ChevronLeft className="w-4 h-4 mr-2" />
                                        Previous
                                    </Button>

                                    <div className="flex gap-2">
                                        <Button
                                            onClick={() => markCard(true)}
                                            className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white shadow-lg shadow-red-900/20 transition-all duration-200 hover:scale-105 border-0"
                                        >
                                            Need Review
                                        </Button>
                                        <Button
                                            onClick={() => markCard(false)}
                                            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-900/20 transition-all duration-200 hover:scale-105 border-0"
                                        >
                                            Got it!
                                        </Button>
                                    </div>

                                    <Button
                                        onClick={nextCard}
                                        disabled={currentIndex === filteredCards.length - 1}
                                        variant="outline"
                                        className="border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 hover:bg-gray-800/50 transition-all"
                                    >
                                        Next
                                        <ChevronRight className="w-4 h-4 ml-2" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
